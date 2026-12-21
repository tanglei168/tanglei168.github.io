import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { BodyAtlas } from "../app/components/BodyAtlas";

const methods = vi.hoisted(() => ({
  select: vi.fn(), setEnvelope: vi.fn(), setSkinOpacity: vi.fn(),
  setSkeleton: vi.fn(), setMuscles: vi.fn(), setMuscleOpacity: vi.fn(), setRotate: vi.fn(), setIsolate: vi.fn(),
  setSpread: vi.fn(), reset: vi.fn(), zoom: vi.fn(), dispose: vi.fn(),
}));
vi.mock("../app/lib/three/body-viewer", () => ({ BodyViewer: class {
  constructor() { Object.assign(this, methods); }
} }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it("offers opaque skin, remembers translucency when hidden, and uncovers an isolated skeleton", async () => {
  render(<BodyAtlas selectedId="bones" selectedName="骨骼" visibleIds={["bones"]} onSelect={() => {}} onExplore={() => {}} />);
  await waitFor(() => expect(methods.setSkinOpacity).toHaveBeenCalledWith(1));
  expect(screen.getByRole("button", { name: "显示皮肤" }).getAttribute("aria-pressed")).toBe("true");
  fireEvent.change(screen.getByRole("slider", { name: "皮肤不透明度" }), { target: { value: "35" } });
  expect(methods.setSkinOpacity).toHaveBeenLastCalledWith(.35);
  fireEvent.click(screen.getByRole("button", { name: "显示皮肤" }));
  expect(methods.setEnvelope).toHaveBeenLastCalledWith(false);
  expect(screen.queryByRole("slider")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "显示皮肤" }));
  expect((screen.getByRole("slider") as HTMLInputElement).value).toBe("35");
  fireEvent.click(screen.getByRole("button", { name: "单独查看所选" }));
  expect(methods.setIsolate).toHaveBeenLastCalledWith(true);
  expect(methods.setEnvelope).toHaveBeenLastCalledWith(false);
  await act(async () => {});
});

it("toggles the muscle layer, auto-shows muscles when selected, and isolates muscles or stomach cleanly", async () => {
  const onExplore = vi.fn();
  const { rerender } = render(
    <BodyAtlas selectedId="stomach" selectedName="胃" visibleIds={["stomach", "muscles", "bones"]} onSelect={() => {}} onExplore={onExplore} />,
  );
  await waitFor(() => expect(methods.setMuscles).toHaveBeenCalledWith(false));
  expect(methods.setMuscleOpacity).toHaveBeenCalledWith(0.65);
  expect(screen.getByRole("button", { name: "显示肌肉" }).getAttribute("aria-pressed")).toBe("false");
  fireEvent.click(screen.getByRole("button", { name: /进入器官 3D/ }));
  expect(onExplore).toHaveBeenCalledWith("stomach");

  // Selecting muscles auto-enables the muscle layer and exposes its opacity slider
  rerender(
    <BodyAtlas selectedId="muscles" selectedName="骨骼肌" visibleIds={["stomach", "muscles", "bones"]} onSelect={() => {}} onExplore={onExplore} />,
  );
  await waitFor(() => expect(methods.setMuscles).toHaveBeenLastCalledWith(true));
  const muscleSlider = screen.getByRole("slider", { name: "肌肉不透明度" }) as HTMLInputElement;
  expect(muscleSlider.value).toBe("65");
  fireEvent.change(muscleSlider, { target: { value: "80" } });
  expect(methods.setMuscleOpacity).toHaveBeenLastCalledWith(0.8);

  // Isolating muscles hides skin and keeps muscles on
  fireEvent.click(screen.getByRole("button", { name: "单独查看所选" }));
  expect(methods.setIsolate).toHaveBeenLastCalledWith(true);
  expect(methods.setEnvelope).toHaveBeenLastCalledWith(false);
  fireEvent.click(screen.getByRole("button", { name: /进入器官 3D/ }));
  expect(onExplore).toHaveBeenCalledWith("muscles");
});

it("hides skin and opaque muscles when entering spread mode", async () => {
  render(
    <BodyAtlas selectedId="heart" selectedName="心脏" visibleIds={["heart", "muscles", "bones"]} onSelect={() => {}} onExplore={() => {}} />,
  );
  await waitFor(() => expect(methods.setMuscles).toHaveBeenCalledWith(false));
  fireEvent.click(screen.getByRole("button", { name: "显示肌肉" }));
  expect(methods.setMuscles).toHaveBeenLastCalledWith(true);
  fireEvent.change(screen.getByRole("slider", { name: "肌肉不透明度" }), { target: { value: "100" } });
  expect(methods.setMuscleOpacity).toHaveBeenLastCalledWith(1);
  fireEvent.click(screen.getByRole("button", { name: "展开器官关系" }));
  expect(methods.setEnvelope).toHaveBeenLastCalledWith(false);
  expect(methods.setMuscles).toHaveBeenLastCalledWith(false);
  expect(methods.setSpread).toHaveBeenLastCalledWith(true);
});

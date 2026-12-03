import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IdentificationPhoto } from "@/components/identification-photo";

afterEach(cleanup);

describe("Camera credential scanning", () => {
  it("keeps the captured photo and scans that same file automatically", () => {
    const onChange = vi.fn();
    const onScan = vi.fn();
    const photo = new File(["photo"], "credencial.jpg", { type: "image/jpeg" });
    render(<IdentificationPhoto file={null} onChange={onChange} onScan={onScan} disabled={false} />);
    fireEvent.change(screen.getByLabelText("Tomar fotografía de identificación"), { target: { files: [photo] } });
    expect(onChange).toHaveBeenCalledWith(photo);
    expect(onScan).toHaveBeenCalledExactlyOnceWith(photo);
  });

  it("does not scan when the camera is cancelled", () => {
    const onChange = vi.fn();
    const onScan = vi.fn();
    render(<IdentificationPhoto file={null} onChange={onChange} onScan={onScan} disabled={false} />);
    fireEvent.change(screen.getByLabelText("Tomar fotografía de identificación"), { target: { files: [] } });
    expect(onChange).not.toHaveBeenCalled();
    expect(onScan).not.toHaveBeenCalled();
  });

  it("keeps a gallery photo and starts its analysis automatically", () => {
    const onChange = vi.fn();
    const onScan = vi.fn();
    const photo = new File(["photo"], "credencial.png", { type: "image/png" });
    render(<IdentificationPhoto file={null} onChange={onChange} onScan={onScan} disabled={false} />);
    fireEvent.change(screen.getByLabelText("Elegir fotografía de identificación"), { target: { files: [photo] } });
    expect(onChange).toHaveBeenCalledWith(photo);
    expect(onScan).toHaveBeenCalledExactlyOnceWith(photo);
  });
});
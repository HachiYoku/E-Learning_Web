import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Login from "./Login";

const auth = vi.hoisted(() => ({ login: vi.fn(), clearLocalSession: vi.fn(), isAuthenticated: false, isBootstrapping: false, user: null }));
vi.mock("../contexts/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("../contexts/ToastContext", () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock("../services/authService", () => ({ resendVerification: vi.fn() }));

function renderLogin(from) {
  return render(<MemoryRouter initialEntries={[{ pathname: "/login", state: from === undefined ? null : { from: { pathname: from } } }]}><Routes><Route path="/login" element={<Login />} /><Route path="/app" element={<p>Dashboard destination</p>} /><Route path="/app/reels" element={<p>Reels destination</p>} /></Routes></MemoryRouter>);
}

beforeEach(() => { auth.login.mockReset().mockResolvedValue({ role: "user" }); });

describe("Login destination", () => {
  it.each([["/app/reels", "Reels destination"], [undefined, "Dashboard destination"], ["//attacker.example", "Dashboard destination"], ["/\\attacker.example", "Dashboard destination"], ["https://attacker.example", "Dashboard destination"]])("safely handles destination %s", async (from, destination) => {
    renderLogin(from);
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "student@example.test" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password" } });
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByText(destination)).toBeTruthy();
  });
});

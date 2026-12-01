import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SocialReels from "./SocialReels";
import Home from "../pages/Home";
import { fetchReels } from "../services/reelService";

vi.mock("../services/reelService", async (importOriginal) => ({ ...(await importOriginal()), fetchReels: vi.fn() }));
const navigation = vi.hoisted(() => ({ navigate: vi.fn(), auth: { isAuthenticated: false, isBootstrapping: false, user: null } }));
vi.mock("react-router-dom", async (importOriginal) => ({ ...(await importOriginal()), useNavigate: () => navigation.navigate }));
vi.mock("../contexts/AuthContext", () => ({ useAuth: () => navigation.auth }));
vi.mock("./Navbar", () => ({ default: () => null }));
vi.mock("./Hero", () => ({ default: () => null }));
vi.mock("./Courses", () => ({ default: () => null }));
vi.mock("./Benefits", () => ({ default: () => null }));
vi.mock("./Article", () => ({ default: () => <section>Thai Learning Insights</section> }));
vi.mock("./MotivationBanner", () => ({ default: () => null }));
vi.mock("./OurServices", () => ({ default: () => null }));
vi.mock("./StudentReview", () => ({ default: () => null }));
vi.mock("./ContactSection", () => ({ default: () => null }));
vi.mock("./Footer", () => ({ default: () => null }));
vi.mock("./Seo", () => ({ default: () => null }));

const reels = [
  { _id: "youtube", platform: "youtube", url: "https://www.youtube.com/watch?v=PXO2x2GDCFY" },
  { _id: "tiktok", platform: "tiktok", url: "https://www.tiktok.com/@arunthai/video/7123456789012345678" },
  { _id: "facebook", platform: "facebook", url: "https://www.facebook.com/reel/123456789012345/" },
];

beforeEach(() => { vi.resetAllMocks(); Object.assign(navigation.auth, { isAuthenticated: false, isBootstrapping: false, user: null }); });

describe("SocialReels", () => {
  it.each([1, 5, 6, 8])("shows up to six reels in published order when %i are available", async (count) => {
    const ordered = Array.from({ length: count }, (_, index) => ({ _id: `ordered-${index}`, platform: "youtube", url: `https://www.youtube.com/watch?v=${String(index).padStart(11, "0")}` }));
    fetchReels.mockResolvedValueOnce(ordered);
    const { container } = render(<SocialReels />);
    await screen.findByRole("button", { name: "See More Reels" });
    const players = Array.from(container.querySelectorAll("iframe"));
    expect(players).toHaveLength(Math.min(count, 6));
    expect(players.map((player) => new URL(player.src).pathname.split("/").pop())).toEqual(ordered.slice(0, 6).map((reel) => new URL(reel.url).searchParams.get("v")));
  });

  it("hides itself when there are no reels or the request fails", async () => {
    fetchReels.mockResolvedValueOnce([]);
    const empty = render(<SocialReels />);
    await waitFor(() => expect(empty.container.innerHTML).toBe(""));
    empty.unmount();
    fetchReels.mockRejectedValueOnce(new Error("network"));
    const failed = render(<SocialReels />);
    await waitFor(() => expect(failed.container.innerHTML).toBe(""));
  });

  it("renders ordered native lazy players without autoplay or custom covers", async () => {
    fetchReels.mockResolvedValueOnce(reels);
    const { container } = render(<SocialReels />);
    const youtube = await screen.findByTitle("YouTube reel");
    const players = Array.from(container.querySelectorAll("iframe"));
    expect(players.map((player) => player.title)).toEqual(["YouTube reel", "TikTok reel", "Facebook reel"]);
    expect(youtube.src).toContain("youtube.com/embed/PXO2x2GDCFY");
    expect(players[1].src).toContain("tiktok.com/player/v1/7123456789012345678");
    expect(players[2].src).toContain(encodeURIComponent(reels[2].url));
    for (const player of players) {
      expect(player.getAttribute("loading")).toBe("lazy");
      expect(player.src).not.toContain("autoplay=1");
      expect(player.closest("article").className).toContain("aspect-[9/16]");
    }
    expect(container.querySelector(".overflow-x-auto")).toBeTruthy();
    expect(screen.queryByText("Watch reel")).toBeNull();
    expect(screen.queryByRole("button", { name: /Play .* reel/ })).toBeNull();
  });

  it("does not embed an untrusted provider URL", async () => {
    fetchReels.mockResolvedValueOnce([{ ...reels[2], url: "https://facebook.com.attacker.test/reel/123" }]);
    const { container } = render(<SocialReels />);
    expect(await screen.findByText("This reel is unavailable")).toBeTruthy();
    expect(container.querySelector("iframe")).toBeNull();
  });

  it("places the shared reels immediately after Insights on the homepage", async () => {
    fetchReels.mockResolvedValueOnce([reels[0]]);
    render(<Home />);
    const player = await screen.findByTitle("YouTube reel");
    const insights = screen.getByText("Thai Learning Insights");
    expect(insights.nextElementSibling).toBe(player.closest("section"));
    expect(player.getAttribute("loading")).toBe("lazy");
    expect(player.src).not.toContain("autoplay=1");
    expect(fetchReels).toHaveBeenCalledTimes(1);
  });

  it("sends guests to login with the reels destination", async () => {
    fetchReels.mockResolvedValueOnce([reels[0]]);
    render(<SocialReels />);
    fireEvent.click(await screen.findByRole("button", { name: "See More Reels" }));
    expect(navigation.navigate).toHaveBeenCalledWith("/login", { state: { from: { pathname: "/app/reels" } } });
  });

  it("sends authenticated students directly to the reels feed", async () => {
    Object.assign(navigation.auth, { isAuthenticated: true, user: { role: "user" } });
    fetchReels.mockResolvedValueOnce([reels[0]]);
    render(<SocialReels />);
    fireEvent.click(await screen.findByRole("button", { name: "See More Reels" }));
    expect(navigation.navigate).toHaveBeenCalledWith("/app/reels");
  });
});

import type { TourId } from "./tour-steps";

/** `done`: já viu ou pulou. `replay`: pediu para rever, e aí vale para qualquer conta. */
type TourStatus = "done" | "replay" | null;

const keyFor = (id: TourId, userId: number | undefined) => `plato-tour:${id}:${userId ?? "anon"}`;

export const readTourStatus = (id: TourId, userId: number | undefined) =>
    localStorage.getItem(keyFor(id, userId)) as TourStatus;

export const markTourDone = (id: TourId, userId: number | undefined) =>
    localStorage.setItem(keyFor(id, userId), "done");

export const requestTourReplay = (userId: number | undefined) => {
    localStorage.setItem(keyFor("home", userId), "replay");
    localStorage.setItem(keyFor("session", userId), "replay");
};

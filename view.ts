// App navigation state (kept in memory; no URL routing needed for this single-page player).
export type View =
  | { kind: "home" }
  | { kind: "search" }
  | { kind: "artist"; name: string }
  | { kind: "liked" }
  | { kind: "playlist"; id: number };

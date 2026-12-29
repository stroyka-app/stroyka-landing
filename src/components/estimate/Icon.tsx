const PATHS = {
  phone:
    "M5 4h3.5l1.8 4.6-2.2 1.5a12 12 0 0 0 5.8 5.8l1.5-2.2 4.6 1.8V19a2 2 0 0 1-2.2 2A17 17 0 0 1 3 6.2A2 2 0 0 1 5 4z",
  mail: "M4 5.5h16v13H4zM4.5 6.5 12 13l7.5-6.5",
  up: "M12 19V5M5.5 11.5 12 5l6.5 6.5",
  close: "M6 6l12 12M18 6L6 18",
  ask: "M4 5h16v11H9.5L5 20v-4H4z",
};

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

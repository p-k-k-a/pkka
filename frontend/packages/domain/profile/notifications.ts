export const NOTIFICATION_KINDS = [
  { title: "Wydarzenia", description: "nowe wydarzenie, przypomnienie przed startem" },
  {
    title: "Twoje zapisy",
    description: "wolne miejsce z listy rezerwowej, zmiana, odwołanie, wiadomość od organizatora",
  },
  { title: "Wpisy i ankiety", description: "nowy wpis, nowa ankieta" },
  {
    title: "Grupy",
    description: "nowi członkowie (raz dziennie o 18:00), decyzja o Twojej grupie",
  },
  { title: "Konto", description: "decyzja o wniosku o weryfikację" },
] as const;

export const NOTIFICATION_FOOTER = "Ważne zmiany w Twoich zapisach przychodzą też e-mailem.";

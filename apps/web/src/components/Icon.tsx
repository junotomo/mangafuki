const paths = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  library: 'M5 4h4v16H5zM11 4h4v16h-4zM17.5 5l3 14.5',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4.5 4.5',
  user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 20c1-4 4-5.5 8-5.5s7 1.5 8 5.5',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M15 5l-7 7 7 7',
  forward: 'M9 5l7 7-7 7',
  skip: 'M6 5l7 7-7 7M17 5v14',
  comment: 'M4 5h16v11H11l-5 4v-4H4z',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z',
  order: 'M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4',
  theme: 'M12 3a9 9 0 1 0 0 18zM12 3a9 9 0 0 1 0 18',
};

/** Ícone decorativo. O nome da ação fica no texto ou no `aria-label` de quem usa. */
export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}

export function Logo() {
  return (
    <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
      <path
        d="M16 3c8 0 13 4.6 13 11s-5 11-13 11c-1.5 0-3-.2-4.3-.5L5 29l1.5-6.5C4.3 20.5 3 17.5 3 14 3 7.6 8 3 16 3z"
        fill="#a4dded"
      />
      <path
        d="M20 8.5v11M15 8.5v8M10 8.5v5"
        stroke="#0e1518"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

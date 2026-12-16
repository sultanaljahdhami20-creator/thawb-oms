const paths = {"dashboard": "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z", "orders": "M8 4H5v17h14V4h-3 M8 3h8v4H8z M8 12h8 M8 16h5", "errors": "M14 6a5 5 0 0 0-6 6L3 17l4 4 5-5a5 5 0 0 0 6-6l-4 4-4-4z", "refunds": "M9 5 4 10l5 5 M4 10h10a6 6 0 0 1 0 12", "suppliers": "M3 21V10l6 3V7l6 3V3h6v18z M7 17h1 M12 17h1 M17 17h1", "reports": "M4 3v18h17 M8 16v-4 M13 16V8 M18 16V5", "documents": "M5 3h10l4 4v14H5z M14 3v5h5 M8 12h8 M8 16h6", "users": "M16 21v-3a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v3 M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M18 3a4 4 0 0 1 0 8 M22 21v-3a4 4 0 0 0-3-4", "expenses": "M3 5h18v14H3z M3 9h18 M15 14h3", "accounts": "M5 3h14v18H5z M8 6h8 M8 11h1 M12 11h1 M16 11h1 M8 15h1 M12 15h1 M16 15h1 M8 18h1 M12 18h1 M16 18h1", "settings": "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1z"}
Object.assign(paths, {
  pause: "M9 5v14M15 5v14",
  play: "M7 4v16l12-8z",
  arrow: "M4 12h16m-7-7 7 7-7 7",
  menu: "M3 5h18M3 12h18M3 19h18",
  close: "M5 5l14 14M19 5 5 19",
  globe: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM3 12h18M12 3c-5 4-5 14 0 18 5-4 5-14 0-18Z",
  moon: "M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z",
  sun: "M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
  logout: "M10 3H4v18h6m-1-9h12l-5-5m5 5-5 5",
  mail: "M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM3 6l9 7 9-7",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2",
  eye: "M2 12Q12-4 22 12 12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  hidden: "M3 3l18 18M9 5q7-2 13 7l-3 4M6 7l-4 5q6 9 14 6M9 10q-1 5 5 5",
  search: "M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM16 16l5 5",
  calendar: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-12 5h2m4 0h2",
  plus: "M12 4v16M4 12h16",
  wallet: "M20 8H5a2 2 0 0 1 0-4h13v4M3 6v12q0 2 2 2h15V8m1 4h-5a2 2 0 0 0 0 4h5z",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2",
  check: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM8 12l3 3 5-6",
  box: "M12 2 2.5 7v10L12 22l9.5-5V7L12 2ZM2.5 7 12 12l9.5-5M12 12v10M7 4.7l9.5 5",
  bolt: "M14 2 4 14h7l-1 8 10-12h-7z",
  trash: "M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  upload: "M4 16v5h16v-5M12 16V3l-5 5m5-5 5 5",
  download: "M4 16v5h16v-5M12 3v13l-5-5m5 5 5-5",
})
export default function UIIcon({name}) {
 return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name] || paths.orders}/></svg>
}

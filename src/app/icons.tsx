type IconName =
  | 'home'
  | 'book'
  | 'headphones'
  | 'flag'
  | 'sliders'
  | 'arrow-left'
  | 'clock'
  | 'check'
  | 'spark'
  | 'pen'
  | 'mic'

const PATHS: Record<IconName, React.ReactNode> = {
  home: <path d="M3.5 10.2 12 3.4l8.5 6.8V20a1 1 0 0 1-1 1H14v-6.4H10V21H4.5a1 1 0 0 1-1-1z" />,
  book: (
    <>
      <path d="M4 4.5h5.5A3.5 3.5 0 0 1 13 8v12a3.5 3.5 0 0 0-3.5-3.5H4z" />
      <path d="M20 4.5h-5.5A3.5 3.5 0 0 0 11 8v12a3.5 3.5 0 0 1 3.5-3.5H20z" />
    </>
  ),
  headphones: (
    <>
      <path d="M4 15v-1.5a8 8 0 0 1 16 0V15" />
      <path d="M4 15a2 2 0 0 1 2-2h1v6H6a2 2 0 0 1-2-2zM20 15a2 2 0 0 0-2-2h-1v6h1a2 2 0 0 0 2-2z" />
    </>
  ),
  flag: (
    <>
      <path d="M6 3v18" />
      <path d="M6 4.5h11l-2.2 4.2L17 13H6" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h9M17 17h3" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="15" cy="17" r="2" />
    </>
  ),
  'arrow-left': <path d="M15 5l-7 7 7 7" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  check: <path d="M5 12.5 9.5 17 19 7" />,
  spark: (
    <>
      <path d="M12 3.5l1.8 4.7 4.7 1.8-4.7 1.8L12 16.5l-1.8-4.7-4.7-1.8 4.7-1.8z" />
      <path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" />
    </>
  ),
  pen: (
    <>
      <path d="M4 20l1.2-4.2L16 5a2.1 2.1 0 0 1 3 3L8.2 18.8z" />
      <path d="M14.5 6.5l3 3" />
    </>
  ),
  mic: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3.5" />
    </>
  ),
}

export function Icon({
  name,
  size = 20,
  className,
}: {
  name: IconName
  size?: number
  className?: string
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  )
}

const PATHS = {
  cam: 'M9 3 7.2 5H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.2L15 3H9Zm3 4.5a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  file: 'M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm7 1.5V9h5.5L13 3.5ZM8 13h8v2H8v-2Zm0 4h8v2H8v-2Z',
  back: 'M15.4 4.6 8 12l7.4 7.4 1.4-1.4-6-6 6-6-1.4-1.4Z',
  info: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 15h-2v-6h2v6Zm0-8h-2V7h2v2Z',
  search: 'M10 3a7 7 0 0 1 5.6 11.2l5.1 5.1-1.4 1.4-5.1-5.1A7 7 0 1 1 10 3Zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z',
  cats: 'M3 5h2v2H3V5Zm4 0h14v2H7V5ZM3 11h2v2H3v-2Zm4 0h14v2H7v-2Zm-4 6h2v2H3v-2Zm4 0h14v2H7v-2Z',
  close: 'm6.4 5 5.6 5.6L17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6l5.6-5.6L5 6.4 6.4 5Z',
  send: 'M3 20V4l19 8-19 8Zm2-3 11.9-5L5 7v3.5l6 1.5-6 1.5V17Z',
  check: 'm9.6 17.6-5.3-5.3 1.4-1.4 3.9 3.9 8.7-8.7 1.4 1.4-10.1 10.1Z',
  circle: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm0 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z',
  checkCircle: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm-1.2 13.6 6.4-6.4-1.4-1.4-5 5-2.4-2.4L7 11.8l3.8 3.8Z',
  tick: 'm9.5 16.2-4.2-4.2-1.4 1.4 5.6 5.6 11-11-1.4-1.4-9.6 9.6Z',
  download: 'M11 4h2v8.2l3.1-3.1 1.4 1.4L12 16l-5.5-5.5 1.4-1.4 3.1 3.1V4ZM5 18h14v2H5v-2Z',
  copy: 'M8 3h11v14h-2V5H8V3ZM5 7h10v14H5V7Zm2 2v10h6V9H7Z',
  share: 'M18 2a3 3 0 1 1-2.2 5l-6.9 4a3 3 0 0 1 0 2l6.9 4a3 3 0 1 1-.9 1.8l-7-4a3 3 0 1 1 0-5.6l7-4A3 3 0 0 1 18 2Z',
  mail: 'M3 5h18v14H3V5Zm2 2.4V17h14V7.4l-7 4.7-7-4.7ZM6.2 7l5.8 3.9L17.8 7H6.2Z',
  clip: 'M8 6v9a4 4 0 0 0 8 0V5a2.5 2.5 0 0 0-5 0v9.5a1 1 0 0 0 2 0V6h2v8.5a3 3 0 0 1-6 0V5a4.5 4.5 0 0 1 9 0v10a6 6 0 0 1-12 0V6h2Z',
} as const;

export function Icon({ name, size = 24, cls, ui }: { name: keyof typeof PATHS | 'more'; size?: number; cls?: string; ui?: string }) {
  return (
    <svg class={cls} data-ui={ui} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {name === 'more' ? (
        <>
          <circle cx="12" cy="5" r="2" fill="currentColor" />
          <circle cx="12" cy="12" r="2" fill="currentColor" />
          <circle cx="12" cy="19" r="2" fill="currentColor" />
        </>
      ) : (
        <path fill="currentColor" d={PATHS[name]} />
      )}
    </svg>
  );
}

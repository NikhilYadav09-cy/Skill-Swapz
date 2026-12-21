// A single set of line icons for both desktop and mobile layouts.
const paths = {
  logout:'<path d="M11 4H5q-2 0-2 2v12q0 2 2 2h6M10 12h11m-4-4 4 4-4 4"/>',
  compass:'<circle cx="12" cy="12" r="9.6"/><path d="m16.5 7.5-2.7 6.3-6.3 2.7 2.7-6.3z"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M8 14h1m3 0h1m3 0h1m-9 3h1m3 0h1"/>',
  message:'<path d="M21.5 11.6a9.4 9.4 0 0 1-13.6 8.6L2.5 22l1.7-5.3A9.5 9.5 0 1 1 21.5 11.6Z"/><path d="M8 10h8m-8 4h5"/>',
  bookmark:'<path d="M6.8 3h10.4A1.8 1.8 0 0 1 19 4.8v16.1c0 .5-.4.7-.9.4L12 17l-6.1 4.3c-.5.3-.9.1-.9-.4V4.8A1.8 1.8 0 0 1 6.8 3Z"/>',
  bell:'<path d="M5 10a7 7 0 1 1 14 0c0 3.2.8 4.7 2 6a1.2 1.2 0 0 1-1 2H4a1.2 1.2 0 0 1-1-2c1.2-1.3 2-2.8 2-6Zm5 11q2 1.8 4 0M12 2v1"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  search:'<circle cx="10.7" cy="10.7" r="7.6"/><path d="m16 16 5 5"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
  palette:'<path d="M22 11c0 4.4-3.7 4.4-6.4 4.4s-3.3 2-2.2 3.6c1.5 2.5-.3 3-2 3A10 10 0 1 1 22 11Z"/><g fill="currentColor" stroke="none"><circle cx="6.7" cy="12.4" r="1.35"/><circle cx="8.4" cy="8.2" r="1.35"/><circle cx="13" cy="6.6" r="1.35"/><circle cx="17" cy="9.3" r="1.35"/></g>',
  code:'<path d="m6.8 7-5 5 5 5m10.4-10 5 5-5 5M14 4l-4 16"/>',
  music:'<path d="M9 18V5l12-2v13M9 9l12-2"/><ellipse cx="6" cy="18" rx="3" ry="2.65"/><ellipse cx="18" cy="16" rx="3" ry="2.65"/>',
  camera:'<path d="M3.8 7h3.1l1.9-3h6.4l1.9 3h3.1Q22 7 22 9v9q0 2-2 2H4q-2 0-2-2V9q0-2 1.8-2Z"/><circle cx="12" cy="13" r="4"/>',
  globe:'<circle cx="12" cy="12" r="9.7"/><ellipse cx="12" cy="12" rx="4.1" ry="9.7"/><path d="M2.5 12h19"/>',
  video:'<rect x="2" y="5" width="14" height="14" rx="2.4"/><path d="m16 10 6-3.4v10.8L16 14"/>',
  sliders:'<path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>',
  swap:'<path d="M3 8h17l-4.5-4.5M21 16H4l4.5 4.5"/>',
  star:'<path d="m12 2 3.12 6.33 7 .99-5.07 4.96 1.2 6.94L12 17.94l-6.25 3.28 1.2-6.94-5.07-4.96 7-.99Z" fill="#ffb531" stroke="#ffb531"/>',
  close:'<path d="M6 6l12 12M18 6 6 18"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  user:'<circle cx="12" cy="8" r="4.5"/><path d="M3 21c0-9 18-9 18 0"/>',
  clock:'<circle cx="12" cy="12" r="9.6"/><path d="M12 6v6l4 2"/>',
  help:'<circle cx="12" cy="12" r="9.6"/><path d="M9 9a3 3 0 1 1 4.2 2.75Q12 12.2 12 14M12 17h.01"/>',
  reset:'<path d="M3 4v6h6M3 10A9 9 0 1 1 4 17"/>',
  plus:'<path d="M4 12h16M12 4v16"/>',
  edit:'<path d="m15.5 5.5 3 3M3 21l5-1L21 7q1-1 0-2l-2-2q-1-1-2 0L4 16Z"/>',
  send:'<path d="m2.8 3.5 18.5 8.1q.75.4 0 .8L2.8 20.5 5 12ZM5 12h7"/>',
  coin:'<g stroke="#c9840d" stroke-width="1.25"><circle cx="12" cy="12" r="10" fill="#ffca4f"/><circle cx="12" cy="12" r="7.4" fill="#ffde77"/><path d="M14.7 8.5h-3.6a1.75 1.75 0 0 0 0 3.5h1.8a1.75 1.75 0 0 1 0 3.5H9.3M12 7v10" stroke-width="1.65"/></g>',
  briefcase:'<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 7V4h8v3M2 12q10 4 20 0M12 12v4"/>'
};
function icon(key, size=20) {
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+paths[key]+'</svg>';
}

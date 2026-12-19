const bindings = [
  ["First / third person", "B"],
  ["Climb / descend", "E / Q"],
  ["Gravity / hover", "G"],
  ["15, 60, 245, 700 m", "1 – 4"],
  ["Move", "W A S D"],
  ["Sprint / boost", "Shift"],
  ["Jump / fly up", "Space"],
  ["Crouch / fly down", "C"],
  ["Lock or release mouse", "F"],
  ["Turn / tilt", "← → / PgUp PgDn"],
  ["Switch fly / walk", "V"],
  ["Return to centre", "R"],
  ["Map & places", "M"],
  ["Time & weather", "T"],
  ["Settings", "P"],
  ["Hide / restore controls", "H"],
  ["This guide", "?"],
];
export function Controls() {
  return (
    <div className="grid gap-3">
      <p className="text-sm text-mist">
        Drag to look. Right-drag to pan in first person or orbit in third
        person. Scroll or pinch to change altitude. Walk lands on a nearby road.
        Choose Agara Lake · swim in Places and hold W to reach shore.
      </p>
      <dl className="divide-y divide-white/10">
        {bindings.map(([label, key]) => (
          <div key={label} className="flex items-center justify-between py-1.5">
            <dt>{label}</dt>
            <dd>
              <kbd className="rounded-md border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-xs text-sun">
                {key}
              </kbd>
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-mist">
        Esc releases the mouse. On touch, drag the joystick to move and hold the
        run or crouch buttons while moving.
      </p>
    </div>
  );
}

type QrMarkProps = {
  className?: string;
  label?: string;
};

function matrix() {
  const n = 29;
  const cells = Array.from({ length: n }, () => Array(n).fill(0));

  const finder = (ox: number, oy: number) => {
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 7; x++) {
        const edge = x === 0 || x === 6 || y === 0 || y === 6;
        const core = x >= 2 && x <= 4 && y >= 2 && y <= 4;
        cells[oy + y][ox + x] = edge || core ? 1 : 0;
      }
    }
  };

  finder(0, 0);
  finder(n - 7, 0);
  finder(0, n - 7);

  let seed = 74193;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const reserved = (x < 9 && y < 9) || (x > n - 10 && y < 9) || (x < 9 && y > n - 10);
      if (!reserved) cells[y][x] = next() > 0.54 ? 1 : 0;
    }
  }

  for (let y = 9; y < 12; y++) {
    for (let x = 9; x < 12; x++) {
      cells[y][x] = x === 9 || x === 11 || y === 9 || y === 11 ? 1 : 0;
    }
  }

  return cells;
}

export function QrMark({ className = "", label = "Illustrative checkout code" }: QrMarkProps) {
  const cells = matrix();
  const modules: React.ReactNode[] = [];

  cells.forEach((row, y) => {
    row.forEach((cell, x) => {
      if (cell) modules.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />);
    });
  });

  return (
    <div className={`relative overflow-hidden rounded-[10px] bg-white ${className}`} role="img" aria-label={label}>
      <svg viewBox="0 0 29 29" width="100%" height="100%" shapeRendering="crispEdges" fill="#0B513D">
        {modules}
      </svg>
      <div className="absolute left-1/2 top-1/2 grid h-[22%] w-[22%] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-[5px] border-[3px] border-white bg-green">
        <svg width="45%" height="45%" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M6.5 4.5v15M6.5 12.5l8.2-8M9.2 12.8l7 6.7" stroke="#DDF05A" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  );
}

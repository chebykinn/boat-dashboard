type Pixel = [x: number, y: number, width: number, height: number, opacity?: number];

const PIXELS = {
  usage: [[9, 18, 6, 6, 0.4], [18, 9, 6, 6, 0.4], [18, 18, 6, 6, 0.4], [0, 18, 6, 6], [9, 9, 6, 6], [18, 0, 6, 6]],
  sandboxes: [[0, 0, 24, 3], [0, 21, 24, 3], [0, 3, 3, 18], [21, 3, 3, 18], [9, 9, 6, 6]],
  docs: [[3, 0, 18, 3], [3, 21, 18, 3], [3, 3, 3, 18], [18, 3, 3, 18], [9, 8, 6, 2], [9, 13, 6, 2]],
  external: [[9, 3, 12, 3], [18, 6, 3, 9], [14, 7, 4, 3], [11, 10, 3, 3], [8, 13, 3, 3], [5, 16, 3, 3]],
} satisfies Record<string, Pixel[]>;

export function Icon({ name, size = 16, className }: { name: keyof typeof PIXELS; size?: number; className?: string }) {
  const pixels: Pixel[] = PIXELS[name];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" shapeRendering="crispEdges" aria-hidden className={className}>
      {pixels.map(([x, y, width, height, opacity]) => (
        <rect key={`${x},${y}`} x={x} y={y} width={width} height={height} opacity={opacity} />
      ))}
    </svg>
  );
}

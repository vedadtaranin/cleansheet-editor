function ridge(points: number[][], rough: number, seed: number) {
  let state = seed;
  const rand = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647 - 0.5;
  };
  function edge([x, y]: number[], [a, b]: number[]): string {
    if (a - x < 2) return " L" + a + " " + b;
    const mid = [
      (x + a) / 2,
      Math.round((y + b) / 2 + rand() * Math.sqrt(a - x) * rough),
    ];
    return edge([x, y], mid) + edge(mid, [a, b]);
  }
  return (
    "M0 230 " +
    points
      .slice(1)
      .map((p, i) => edge(points[i], p))
      .join("") +
    " V230Z"
  );
}
export function Landscape() {
  return (
    <svg
      viewBox="0 0 960 220"
      preserveAspectRatio="xMidYMid slice"
      className="land"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#92bbef" />
          <stop offset=".76" stopColor="#fff0cb" />
        </linearGradient>
        <filter id="grain">
          <feTurbulence
            baseFrequency=".57"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
        <path
          id="pine"
          d="M0 0L-3 10 -1 9 -5 16 -2 15 -7 23 -4 22 -9 30 -1 29 -1 33 1 33 1 29 9 30 4 22 7 23 2 15 5 16 1 9 3 10Z"
        />
      </defs>
      <rect width="960" height="220" fill="url(#sky)" />
      <circle cx="672" cy="82" r="44" fill="#fff9dc" />
      <path
        fill="#a5bde0"
        d={ridge(
          [
            [0, 132],
            [140, 80],
            [250, 119],
            [378, 51],
            [420, 87],
            [445, 74],
            [560, 132],
            [640, 110],
            [705, 142],
            [836, 71],
            [960, 121],
          ],
          1.5,
          53,
        )}
      />
      <path
        fill="#fff4e0"
        d="M319 84l59-35 42 38-42-25-3 14-9-9-26 13 8-9zM787 95l50-26 39 22-37-11-18 10 5-9z"
      />
      <path
        fill="#608cc5"
        d={ridge(
          [
            [0, 50],
            [55, 69],
            [103, 44],
            [169, 101],
            [195, 86],
            [344, 152],
            [480, 117],
            [573, 164],
            [686, 139],
            [746, 110],
            [827, 132],
            [960, 31],
          ],
          1.6,
          100,
        )}
      />
      <path
        fill="#37649e"
        d={ridge(
          [
            [0, 89],
            [130, 123],
            [202, 143],
            [280, 131],
            [460, 194],
            [710, 158],
            [865, 104],
            [960, 83],
          ],
          0.85,
          210,
        )}
      />
      {[0, 1].map((side) => (
        <g
          key={side}
          fill="#173962"
          transform={side ? "translate(960 0) scale(-1 1)" : ""}
        >
          <path d="M0 124Q190 193 521 218V225H0Z" />
          {Array.from({ length: 115 }, (_, i) => {
            const x = i * 4;
            const s =
              (0.32 + Math.abs(Math.sin(i * 384)) * 1.93) * (1 - i / 120) ** 2;
            return (
              <use
                key={i}
                href="#pine"
                transform={
                  "translate(" +
                  x +
                  " " +
                  (137 + x * 0.32 - x * x * 0.00032 - s * 31) +
                  ") scale(" +
                  s +
                  ")"
                }
              />
            );
          })}
        </g>
      ))}
      <path
        stroke="#375783"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
        d="M512 46q7 0 10 5 3-6 10-7m20-14q5 0 8 4 2-4 7-5m-6 32q5 0 7 3 3-4 7-4"
      />
      <rect
        width="100%"
        height="100%"
        filter="url(#grain)"
        opacity=".22"
        style={{ mixBlendMode: "multiply" }}
      />
    </svg>
  );
}

export const GESTURE_GUIDE_ITEMS = [
  {
    id: 'open',
    title: 'Open Palm',
    effect: 'Spiral Galaxy',
    desc: 'Particles gather into a rotating spiral galaxy that follows your hand.',
    svg: `
      <svg viewBox="0 0 48 48" class="g-icon g-galaxy" aria-hidden="true">
        <circle cx="24" cy="24" r="3.5" fill="currentColor" />
        <path class="spin-slow" d="M24 24c4-6 12-5 14 2s-5 14-14 14-16-8-14-17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity=".85"/>
        <path class="spin-slow" d="M24 24c-4 6-12 5-14-2s5-14 14-14 16 8 14 17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity=".55"/>
      </svg>
    `,
  },
  {
    id: 'fist',
    title: 'Closed Fist',
    effect: 'Black Hole',
    desc: 'Everything collapses into a dense glowing singularity and accretion disk.',
    svg: `
      <svg viewBox="0 0 48 48" class="g-icon g-blackhole" aria-hidden="true">
        <ellipse class="pulse-ring" cx="24" cy="24" rx="16" ry="7" fill="none" stroke="currentColor" stroke-width="1.8" transform="rotate(-22 24 24)" />
        <circle cx="24" cy="24" r="6" fill="#030510" stroke="currentColor" stroke-width="1.8" />
      </svg>
    `,
  },
  {
    id: 'supernova',
    title: 'Fist → Open',
    effect: 'Supernova',
    desc: 'Release a closed fist to detonate a shockwave ring and screen flash.',
    svg: `
      <svg viewBox="0 0 48 48" class="g-icon g-supernova" aria-hidden="true">
        <circle class="burst-core" cx="24" cy="24" r="4" fill="currentColor" />
        <circle class="burst-ring" cx="24" cy="24" r="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="4 4" />
        <path class="burst-rays" d="M24 5v6M24 37v6M5 24h6M37 24h6M10.5 10.5l4.5 4.5M33 33l4.5 4.5M37.5 10.5L33 15M15 33l-4.5 4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
      </svg>
    `,
  },
  {
    id: 'pinch',
    title: 'Pinch (Thumb + Index)',
    effect: 'Star Stream',
    desc: 'Pulls stars into a tight glowing lightsaber beam between your fingers.',
    svg: `
      <svg viewBox="0 0 48 48" class="g-icon g-pinch" aria-hidden="true">
        <line class="beam-glow" x1="9" y1="36" x2="39" y2="12" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" />
        <circle class="spark-a" cx="12" cy="33.5" r="3" fill="currentColor" />
        <circle class="spark-b" cx="36" cy="14.5" r="3" fill="currentColor" />
      </svg>
    `,
  },
  {
    id: 'twohands',
    title: 'Two Hands',
    effect: 'Stretch & Rotate',
    desc: 'Move hands apart or together to scale; tilt and rotate in 3D.',
    svg: `
      <svg viewBox="0 0 48 48" class="g-icon g-twohands" aria-hidden="true">
        <path class="expand-left" d="M16 18l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <path class="expand-right" d="M32 18l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="24" cy="24" r="4" fill="none" stroke="currentColor" stroke-width="1.8" />
      </svg>
    `,
  },
  {
    id: 'peace',
    title: 'Peace Sign',
    effect: 'Saturn',
    desc: 'Sculpts the particle cloud into a ringed planet suspended in space.',
    svg: `
      <svg viewBox="0 0 48 48" class="g-icon g-saturn" aria-hidden="true">
        <g class="tilt-float">
          <circle cx="24" cy="24" r="8" fill="none" stroke="currentColor" stroke-width="1.8" />
          <ellipse cx="24" cy="24" rx="18" ry="5.5" fill="none" stroke="currentColor" stroke-width="1.8" transform="rotate(-24 24 24)" />
        </g>
      </svg>
    `,
  },
  {
    id: 'point',
    title: 'Pointing Finger',
    effect: 'Comet',
    desc: 'Stars trail your fingertip like a luminous comet painting 3D light.',
    svg: `
      <svg viewBox="0 0 48 48" class="g-icon g-comet" aria-hidden="true">
        <path class="comet-tail" d="M8 36C16 32 24 24 35 13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="30" />
        <circle cx="36" cy="12" r="4" fill="currentColor" />
      </svg>
    `,
  },
  {
    id: 'clap',
    title: 'Clap',
    effect: 'Shockwave',
    desc: 'Bring both palms together fast to send a shockwave ripple across space.',
    svg: `
      <svg viewBox="0 0 48 48" class="g-icon g-clap" aria-hidden="true">
        <circle class="wave-outer" cx="24" cy="24" r="15" fill="none" stroke="currentColor" stroke-width="1.8" />
        <circle class="wave-inner" cx="24" cy="24" r="8" fill="none" stroke="currentColor" stroke-width="1.8" />
        <circle cx="24" cy="24" r="2.5" fill="currentColor" />
      </svg>
    `,
  },
];

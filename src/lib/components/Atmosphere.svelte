<!-- Fixed, full-viewport morphing gradient shared by every screen.
     Text sits on top of a dark scrim so WCAG AA holds at worst-case blends. -->
<div class="atmo" aria-hidden="true">
  <div class="atmo__blobs"></div>
  <div class="atmo__scrim"></div>
</div>

<style>
  .atmo {
    position: fixed;
    inset: 0;
    z-index: 0;
    overflow: hidden;
    pointer-events: none;
    background-color: var(--lock-base);
  }

  /* Pure CSS multi-color morphing gradient (#11151C / #212D40 / #364156 + brights) */
  .atmo__blobs {
    position: absolute;
    inset: -35%;
    background-color: var(--lock-base);
    background-image:
      radial-gradient(56% 52% at 24% 20%, var(--lock-slate) 0%, transparent 72%),
      radial-gradient(60% 54% at 78% 76%, var(--lock-mid) 0%, transparent 74%),
      radial-gradient(46% 44% at 20% 28%, var(--lock-c4) 0%, transparent 70%),
      radial-gradient(48% 46% at 82% 24%, var(--lock-c2) 0%, transparent 68%),
      radial-gradient(50% 48% at 72% 80%, var(--lock-c1) 0%, transparent 70%),
      radial-gradient(44% 46% at 18% 78%, var(--lock-c3) 0%, transparent 70%);
    background-size: 135% 135%;
    filter: saturate(1.16);
    will-change: transform, background-position;
    animation: vd-morph-drift 22s ease-in-out infinite alternate;
  }

  .atmo__blobs::after {
    content: '';
    position: absolute;
    inset: 0;
    background-image:
      radial-gradient(42% 44% at 56% 46%, var(--lock-c2) 0%, transparent 68%),
      radial-gradient(40% 40% at 38% 64%, var(--lock-c1) 0%, transparent 70%);
    opacity: 0.52;
    mix-blend-mode: screen;
    will-change: transform;
    animation: vd-morph-counter 29s ease-in-out infinite alternate;
  }

  /* Scrim keeps the gradient as glow while text stays WCAG AA */
  .atmo__scrim {
    position: absolute;
    inset: 0;
    background:
      linear-gradient(
        180deg,
        rgba(17, 21, 28, 0.72) 0%,
        rgba(17, 21, 28, 0.78) 55%,
        rgba(17, 21, 28, 0.84) 100%
      );
  }

  @keyframes vd-morph-drift {
    0% {
      transform: translate3d(-4%, -3%, 0) scale(1.04) rotate(0deg);
      background-position: 0% 0%, 100% 100%, 0% 0%, 100% 0%, 100% 100%, 0% 100%;
    }
    33% {
      transform: translate3d(5%, -5%, 0) scale(1.12) rotate(5deg);
      background-position: 30% 20%, 70% 80%, 35% 25%, 70% 15%, 65% 85%, 25% 70%;
    }
    66% {
      transform: translate3d(-3%, 5%, 0) scale(1.08) rotate(-4deg);
      background-position: 20% 60%, 80% 40%, 15% 65%, 85% 45%, 45% 60%, 55% 25%;
    }
    100% {
      transform: translate3d(4%, 3%, 0) scale(1.14) rotate(3deg);
      background-position: 55% 15%, 30% 75%, 60% 10%, 25% 75%, 80% 35%, 10% 55%;
    }
  }

  @keyframes vd-morph-counter {
    0% {
      transform: translate3d(4%, 4%, 0) scale(1.05) rotate(0deg);
    }
    50% {
      transform: translate3d(-6%, -4%, 0) scale(1.15) rotate(-6deg);
    }
    100% {
      transform: translate3d(3%, -5%, 0) scale(1.08) rotate(4deg);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .atmo__blobs,
    .atmo__blobs::after {
      animation: none;
      will-change: auto;
    }
  }
</style>

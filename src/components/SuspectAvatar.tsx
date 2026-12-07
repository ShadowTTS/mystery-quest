import { useEffect, useId, useRef } from 'react';
import { AnimatePresence, m, useAnimate } from 'framer-motion';
import type { Suspect } from '../types/game';

interface SuspectAvatarProps {
  suspect: Suspect;
  size?: 'sm' | 'md' | 'lg' | 'stage';
  stress?: number;
  isBroken?: boolean;
  isSelected?: boolean;
  recoilKey?: number;
  reducedMotion?: boolean;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg' | 'stage', string> = {
  sm: 'h-12 w-12',
  md: 'h-16 w-16',
  lg: 'h-20 w-20',
  stage: 'h-[43vh] min-h-[240px] max-h-[390px] aspect-[8/9]'
};

interface RigMotionProps {
  suspectId: string;
  isRattled: boolean;
  isBroken: boolean;
  isStage: boolean;
  isCritical: boolean;
  isElevated: boolean;
  reducedMotion: boolean;
}

// Sculpted adult silhouettes in 320x360 editorial noir composition.
// Depth uses back-to-front shadow planes and an overhead Fresnel backlit rim mask
// (sharp specular outer silhouette + blurred inward shadow cutout) rather than wireframes.
function RiggedNoirSilhouette({
  suspectId,
  isRattled,
  isBroken,
  isStage,
  isCritical,
  isElevated,
  reducedMotion
}: RigMotionProps) {
  const uid = useId().replace(/:/g, '');

  const rimColor = isCritical
    ? 'oklch(0.76 0.19 22 / 0.92)'
    : isElevated
      ? 'oklch(0.86 0.14 82 / 0.94)'
      : 'oklch(0.84 0.12 82 / 0.82)';
  const rimSoft = isCritical
    ? 'oklch(0.64 0.21 24 / 0.44)'
    : 'oklch(0.80 0.13 82 / 0.34)';
  const coolSideRim = 'oklch(0.62 0.04 242 / 0.32)';
  const haloCenter = isCritical
    ? 'oklch(0.56 0.22 25 / 0.26)'
    : 'oklch(0.82 0.14 82 / 0.19)';

  // Deep obsidian figure values (luminance steps strictly subtle for studio noir)
  const coreShadow = '#05070b';
  const slatePlane = '#0b1018';
  const lapelPlane = '#101722';
  const tiePlane = '#131b28';
  const pocketPlane = '#192230';

  const animateRig = isStage && !reducedMotion;
  const breathDuration = isRattled
    ? suspectId === 's1'
      ? 1.55
      : 1.95
    : suspectId === 's3'
      ? 4.1
      : 3.1;

  const headIdle = !animateRig
    ? { rotate: 0, y: 0 }
    : isBroken
      ? { rotate: suspectId === 's2' ? 5.5 : -6.5, y: 7 }
      : suspectId === 's1'
        ? {
            rotate: isRattled ? [0, -2.1, 1.4, -0.9, 0] : [0, -1.1, 0.7, 0],
            y: isRattled ? [0, -1.8, 0] : [0, -1.2, 0]
          }
        : suspectId === 's2'
          ? { rotate: isRattled ? [0, 1.1, 0] : [0, 0.5, 0], y: [0, -0.8, 0] }
          : { rotate: [0, -0.5, 0], y: [0, -1, 0] };

  const torsoIdle = !animateRig
    ? { scaleY: 1, y: 0 }
    : isBroken
      ? { scaleY: 0.965, y: 6 }
      : {
          scaleY: [1, suspectId === 's1' ? 1.015 : 1.01, 1],
          y: [0, suspectId === 's1' ? -2.2 : -1.3, 0]
        };

  const tieFollow = !animateRig
    ? { rotate: 0 }
    : isBroken
      ? { rotate: -3.2 }
      : suspectId === 's1'
        ? { rotate: isRattled ? [-1.4, 1.8, -1.4] : [-0.7, 1.0, -0.7] }
        : { rotate: 0 };

  // Unified silhouette paths per character (used for both obsidian fill and overhead Fresnel mask)
  const s1TorsoD =
    'M132 146 L128 171 C116 177 88 186 64 206 C42 225 32 276 26 360 L294 360 C288 278 278 228 254 207 C229 187 201 178 184 170 L177 148 Z';
  const s1HeadD =
    'M131 153 C124 139 120 124 120 105 C119 88 122 72 132 60 C138 52 146 47 156 45 C163 43 171 45 178 49 C183 45 190 48 195 54 C202 62 204 71 203 79 C205 83 206 87 205 91 L211 103 C213 107 210 110 205 111 L204 116 L206 121 C206 124 203 126 202 128 C201 138 193 145 178 148 L178 158 L131 153 Z';

  const s2TorsoD =
    'M134 148 L131 172 C104 182 64 192 40 212 C22 227 16 274 12 360 L308 360 C304 274 297 227 278 212 C254 192 214 182 186 172 L183 148 Z';
  const s2HeadD =
    'M184 156 C193 141 198 124 198 104 C199 81 191 61 176 50 C164 41 146 42 132 52 C121 60 115 73 115 86 L109 102 C107 106 110 109 115 110 L116 116 L114 122 C114 126 117 128 119 131 C121 140 128 147 141 150 L141 160 L184 156 Z';

  const s3TorsoD =
    'M132 144 L118 140 L103 172 C76 180 48 192 32 214 C14 238 8 286 4 360 L316 360 C312 286 306 238 288 214 C272 192 244 180 217 172 L202 140 L188 144 Z';
  const s3HeadD =
    'M128 150 C120 135 116 118 117 98 C117 72 131 50 155 46 C179 42 197 56 201 77 L207 97 C209 102 206 105 201 107 L200 114 L202 120 C202 125 198 127 196 131 C194 141 186 148 175 150 L175 162 L128 150 Z';

  return (
    <svg viewBox="0 0 320 360" aria-hidden="true" className="h-full w-full">
      <defs>
        {/* Overhead lamp atmospheric glow */}
        <radialGradient id={`halo-${uid}`} cx="50%" cy="22%" r="58%">
          <stop offset="0%" stopColor={haloCenter} />
          <stop offset="55%" stopColor={rimSoft} stopOpacity="0.14" />
          <stop offset="100%" stopColor="transparent" />
        </radialGradient>

        {/* Directional volumetric noir fill: brighter mist at extreme upper rim, pure obsidian depth below */}
        <linearGradient id={`noir-fill-${uid}`} x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor="#121822" />
          <stop offset="22%" stopColor="#090d14" />
          <stop offset="100%" stopColor={coreShadow} />
        </linearGradient>

        {/* Overhead backlit Fresnel rim gradient (strong warm crest above, cool slate side shadow) */}
        <linearGradient id={`fresnel-grad-${uid}`} x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor={rimColor} />
          <stop offset="38%" stopColor={rimSoft} />
          <stop offset="72%" stopColor={coolSideRim} />
          <stop offset="100%" stopColor="transparent" />
        </linearGradient>

        {isStage && (
          <filter id={`soft-blur-${uid}`} x="-12%" y="-12%" width="124%" height="124%">
            <feGaussianBlur stdDeviation="2.6" />
          </filter>
        )}

        {suspectId === 's1' && (
          <clipPath id={`s1-lens-clip-${uid}`}>
            <path d="M161 91 L183 92 L182 103 L162 102 Z" />
            <path d="M190 92 L203 91 L202 101 L190 102 Z" />
          </clipPath>
        )}

        {/* Exact Fresnel masks: light leaks ONLY along top/outer edges facing overhead lamp */}
        <mask id={`head-rim-mask-s1-${uid}`}>
          <path d={s1HeadD} fill="white" />
          <path
            d={s1HeadD}
            fill="black"
            transform="translate(-1.5, 4.2)"
            filter={isStage ? `url(#soft-blur-${uid})` : undefined}
          />
        </mask>
        <mask id={`torso-rim-mask-s1-${uid}`}>
          <path d={s1TorsoD} fill="white" />
          <path
            d={s1TorsoD}
            fill="black"
            transform="translate(0, 4.5)"
            filter={isStage ? `url(#soft-blur-${uid})` : undefined}
          />
        </mask>

        <mask id={`head-rim-mask-s2-${uid}`}>
          <path d={s2HeadD} fill="white" />
          <path
            d={s2HeadD}
            fill="black"
            transform="translate(1.5, 4.2)"
            filter={isStage ? `url(#soft-blur-${uid})` : undefined}
          />
        </mask>
        <mask id={`torso-rim-mask-s2-${uid}`}>
          <path d={s2TorsoD} fill="white" />
          <path
            d={s2TorsoD}
            fill="black"
            transform="translate(0, 4.5)"
            filter={isStage ? `url(#soft-blur-${uid})` : undefined}
          />
        </mask>

        <mask id={`head-rim-mask-s3-${uid}`}>
          <path d={s3HeadD} fill="white" />
          <path
            d={s3HeadD}
            fill="black"
            transform="translate(-1.5, 4.2)"
            filter={isStage ? `url(#soft-blur-${uid})` : undefined}
          />
        </mask>
        <mask id={`torso-rim-mask-s3-${uid}`}>
          <path d={s3TorsoD} fill="white" />
          <path
            d={s3TorsoD}
            fill="black"
            transform="translate(0, 5.2)"
            filter={isStage ? `url(#soft-blur-${uid})` : undefined}
          />
        </mask>
      </defs>

      {/* Atmospheric cone */}
      <rect x="0" y="0" width="320" height="360" fill={`url(#halo-${uid})`} />

      {/* ================================================================= */}
      {/* S1: JAMES LIANG — Anxious Engineer, 3/4 Right Profile             */}
      {/* ================================================================= */}
      {suspectId === 's1' && (
        <g>
          {/* Back-to-front Layer 1: Torso & Relaxed Collar */}
          <m.g
            animate={torsoIdle}
            transition={{
              duration: breathDuration,
              repeat: isBroken ? 0 : Infinity,
              ease: 'easeInOut'
            }}
            style={{ transformOrigin: '160px 350px' }}
          >
            {/* Base silhouette mass */}
            <path d={s1TorsoD} fill={`url(#noir-fill-${uid})`} />
            {/* Subtle tailored coat lapel & shirt V tonal planes (no golden wireframes) */}
            <path d="M128 172 L159 252 L185 172 Z" fill={slatePlane} />
            <path d="M112 184 L145 278 L158 252 L129 171 Z" fill={lapelPlane} />
            <path d="M204 184 L173 276 L159 252 L184 171 Z" fill={lapelPlane} />

            {/* Loosened tie with overlapping sway rig */}
            <m.g
              animate={tieFollow}
              transition={{
                duration: breathDuration * 0.9,
                repeat: isBroken ? 0 : Infinity,
                ease: 'easeInOut'
              }}
              style={{ transformOrigin: '160px 180px' }}
            >
              <path
                d="M155 180 L165 180 L163 192 L156 192 Z"
                fill={tiePlane}
              />
              <path
                d="M157 192 L163 192 L169 296 L161 312 L152 296 Z"
                fill={tiePlane}
              />
            </m.g>

            {/* Studio overhead Fresnel rim across upper shoulders & collar crest */}
            <path
              d={s1TorsoD}
              fill={`url(#fresnel-grad-${uid})`}
              mask={`url(#torso-rim-mask-s1-${uid})`}
              opacity={isStage ? 0.95 : 1}
            />
          </m.g>

          {/* Back-to-front Layer 2: Seamless 3/4 Right Profile Head & Tousled Crown */}
          <m.g
            animate={headIdle}
            transition={{
              duration: breathDuration,
              repeat: isBroken ? 0 : Infinity,
              ease: 'easeInOut'
            }}
            style={{ transformOrigin: '156px 160px' }}
          >
            {/* Tousled hair crest integrated cleanly into crown silhouette */}
            <path
              d="M122 96 C113 80 120 56 142 47 C154 41 169 40 183 47 C192 43 200 49 205 58 C209 65 208 75 204 82 C196 66 177 58 156 60 C138 62 128 76 122 96 Z"
              fill={coreShadow}
            />
            <path d={s1HeadD} fill={`url(#noir-fill-${uid})`} />

            {/* Subtle studio cheek/temple shadow gradient on left ear */}
            <path
              d="M127 101 C121 101 120 112 124 120 C127 125 131 124 133 118"
              fill={slatePlane}
            />

            {/* Overhead Fresnel rim catching tousled hair crest, forehead & nose bridge ONLY */}
            <path
              d={s1HeadD}
              fill={`url(#fresnel-grad-${uid})`}
              mask={`url(#head-rim-mask-s1-${uid})`}
              opacity={isStage ? 0.95 : 1}
            />

            {/* Understated thin-rim eyeglasses (top bar gleam + subtle glass reflection) */}
            <g>
              <line
                x1="133"
                y1="98"
                x2="161"
                y2="94"
                stroke={rimColor}
                strokeWidth="1.2"
                strokeOpacity="0.65"
              />
              <path
                d="M161 91 L183 92 L182 103 L162 102 Z"
                fill="oklch(0.84 0.12 82 / 0.1)"
                stroke={rimColor}
                strokeWidth="1.25"
                strokeOpacity="0.75"
              />
              <path
                d="M190 92 L203 91 L202 101 L190 102 Z"
                fill="oklch(0.84 0.12 82 / 0.1)"
                stroke={rimColor}
                strokeWidth="1.2"
                strokeOpacity="0.75"
              />
              <line
                x1="183"
                y1="95"
                x2="190"
                y2="95"
                stroke={rimColor}
                strokeWidth="1.1"
                strokeOpacity="0.7"
              />
              {animateRig && (
                <m.rect
                  x="152"
                  y="88"
                  width="9"
                  height="22"
                  fill="oklch(0.95 0.05 85 / 0.28)"
                  clipPath={`url(#s1-lens-clip-${uid})`}
                  animate={{ x: [152, 212, 152] }}
                  transition={{
                    duration: isRattled ? 3.2 : 5.4,
                    repeat: Infinity,
                    ease: 'easeInOut'
                  }}
                />
              )}
            </g>
          </m.g>
        </g>
      )}

      {/* ================================================================= */}
      {/* S2: OLIVER SCHMIDT — Tailored Executive, 3/4 Left Profile         */}
      {/* ================================================================= */}
      {suspectId === 's2' && (
        <g>
          {/* Back-to-front Layer 1: Wide Structured Executive Shoulders & Peak Lapels */}
          <m.g
            animate={torsoIdle}
            transition={{
              duration: breathDuration,
              repeat: isBroken ? 0 : Infinity,
              ease: 'easeInOut'
            }}
            style={{ transformOrigin: '160px 350px' }}
          >
            <path d={s2TorsoD} fill={`url(#noir-fill-${uid})`} />

            {/* Tailored tonal shirt V & crisp executive notch lapels */}
            <path d="M132 173 L160 256 L186 173 Z" fill={slatePlane} />
            <path d="M104 186 L138 282 L159 256 L131 173 Z" fill={lapelPlane} />
            <path d="M214 186 L181 282 L160 256 L186 173 Z" fill={lapelPlane} />

            {/* Crisp Windsor tie in dark silk contrast */}
            <path d="M153 181 L167 181 L164 195 L156 195 Z" fill={tiePlane} />
            <path
              d="M156 195 L164 195 L169 306 L160 322 L151 306 Z"
              fill={tiePlane}
            />

            {/* Tailored silk breast pocket square subtle gleam */}
            <path d="M210 254 L232 246 L236 258 L210 262 Z" fill={pocketPlane} />
            <line
              x1="210"
              y1="254"
              x2="232"
              y2="246"
              stroke={rimColor}
              strokeWidth="1.2"
              strokeOpacity="0.65"
            />

            {/* Studio overhead Fresnel rim across wide shoulders */}
            <path
              d={s2TorsoD}
              fill={`url(#fresnel-grad-${uid})`}
              mask={`url(#torso-rim-mask-s2-${uid})`}
              opacity={isStage ? 0.92 : 1}
            />
          </m.g>

          {/* Back-to-front Layer 2: Groomed 3/4 Left-Facing Executive Profile */}
          <m.g
            animate={headIdle}
            transition={{
              duration: breathDuration,
              repeat: isBroken ? 0 : Infinity,
              ease: 'easeInOut'
            }}
            style={{ transformOrigin: '162px 160px' }}
          >
            <path d={s2HeadD} fill={`url(#noir-fill-${uid})`} />
            {/* Right-side ear plane */}
            <path
              d="M191 102 C197 102 199 113 195 121 C192 126 188 124 186 118"
              fill={slatePlane}
            />
            {/* Clean parted executive silhouette Fresnel rim (no interior hairline stroke) */}
            <path
              d={s2HeadD}
              fill={`url(#fresnel-grad-${uid})`}
              mask={`url(#head-rim-mask-s2-${uid})`}
              opacity={isStage ? 0.94 : 1}
            />
          </m.g>
        </g>
      )}

      {/* ================================================================= */}
      {/* S3: HEINZ-JAKOB NEUSSER — Towering Overcoat Director, 3/4 Right   */}
      {/* ================================================================= */}
      {suspectId === 's3' && (
        <g>
          {/* Back-to-front Layer 1: Upturned Coat Collar Back + Massive Coat Shoulders */}
          <m.g
            animate={torsoIdle}
            transition={{
              duration: breathDuration,
              repeat: isBroken ? 0 : Infinity,
              ease: 'easeInOut'
            }}
            style={{ transformOrigin: '160px 352px' }}
          >
            {/* Heavy coat silhouette */}
            <path d={s3TorsoD} fill={`url(#noir-fill-${uid})`} />
            {/* Upturned rear coat collar flanking the neck (sculpted volume behind jaw) */}
            <path
              d="M116 142 L100 182 L134 218 L184 218 L220 182 L202 142 L182 152 L138 152 Z"
              fill={slatePlane}
            />
            {/* Heavy wide overcoat peaked lapels descending into chest */}
            <path d="M90 194 L128 310 L158 268 L122 162 Z" fill={lapelPlane} />
            <path d="M230 194 L192 310 L162 268 L198 162 Z" fill={lapelPlane} />
            <path d="M138 176 L160 264 L182 176 Z" fill={tiePlane} />

            {/* Studio overhead Fresnel rim along upturned collar wings and massive shoulders */}
            <path
              d={s3TorsoD}
              fill={`url(#fresnel-grad-${uid})`}
              mask={`url(#torso-rim-mask-s3-${uid})`}
              opacity={isStage ? 0.95 : 1}
            />
          </m.g>

          {/* Back-to-front Layer 2: Heavy-Jawed Commanding Senior Profile */}
          <m.g
            animate={headIdle}
            transition={{
              duration: breathDuration,
              repeat: isBroken ? 0 : Infinity,
              ease: 'easeInOut'
            }}
            style={{ transformOrigin: '158px 158px' }}
          >
            <path d={s3HeadD} fill={`url(#noir-fill-${uid})`} />
            {/* Deep ear recess */}
            <path
              d="M123 101 C117 101 116 112 120 121 C123 126 127 124 129 118"
              fill={slatePlane}
            />
            {/* Overhead Fresnel rim catching swept crown & authoritative brow/nose edge */}
            <path
              d={s3HeadD}
              fill={`url(#fresnel-grad-${uid})`}
              mask={`url(#head-rim-mask-s3-${uid})`}
              opacity={isStage ? 0.94 : 1}
            />
          </m.g>
        </g>
      )}
    </svg>
  );
}

export function SuspectAvatar({
  suspect,
  size = 'md',
  stress = 0,
  isBroken = false,
  isSelected = false,
  recoilKey = 0,
  reducedMotion = false
}: SuspectAvatarProps) {
  const isCritical = isBroken || stress >= 75;
  const isElevated = stress >= 45 && !isCritical;
  const [scope, animate] = useAnimate();
  const prevRecoilKey = useRef(recoilKey);

  // Trigger dramatic body lunge/recoil when newly cracked with contradicting evidence
  useEffect(() => {
    if (size !== 'stage' || reducedMotion) {
      prevRecoilKey.current = recoilKey;
      return;
    }
    if (recoilKey === prevRecoilKey.current || recoilKey === 0) {
      prevRecoilKey.current = recoilKey;
      return;
    }
    prevRecoilKey.current = recoilKey;

    let cancelled = false;
    const runRecoil = async () => {
      if (cancelled || !scope.current) return;
      await animate(
        scope.current,
        {
          x: [0, -14, 11, -6, 3, 0],
          y: [0, 4, -2, 0],
          scaleY: [1, 0.95, 1.02, 1],
          scaleX: [1, 1.03, 0.99, 1]
        },
        { duration: 0.42, ease: 'easeOut' }
      );
    };

    void runRecoil();
    return () => {
      cancelled = true;
    };
  }, [animate, recoilKey, reducedMotion, scope, size]);

  if (size === 'stage') {
    return (
      <div
        ref={scope}
        style={{ transformOrigin: 'bottom center' }}
        className={`relative shrink-0 overflow-hidden select-none ${SIZE_CLASSES.stage}`}
      >
        <m.div
          key={suspect.id}
          initial={reducedMotion ? false : { opacity: 0, y: 12, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : { type: 'spring', stiffness: 320, damping: 26 }
          }
          className="h-full w-full"
        >
          <RiggedNoirSilhouette
            suspectId={suspect.id}
            isRattled={isCritical && !isBroken}
            isBroken={isBroken}
            isStage
            isCritical={isCritical}
            isElevated={isElevated}
            reducedMotion={reducedMotion}
          />
        </m.div>

        <AnimatePresence>
          {(isBroken || (isCritical && !isBroken)) && (
            <m.div
              key={isBroken ? 'broken' : 'rattled'}
              initial={
                reducedMotion
                  ? { opacity: 1, scale: 1 }
                  : { opacity: 0, scale: 1.25 }
              }
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: reducedMotion ? 1 : 0 }}
              transition={
                reducedMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 420, damping: 22 }
              }
              className={`pointer-events-none absolute top-2 right-2 border px-2.5 py-1 text-xs font-semibold ${
                isBroken
                  ? 'border-crimson bg-well text-crimson-ink'
                  : 'border-tungsten bg-well text-tungsten'
              }`}
            >
              {isBroken ? 'Alibi broken' : 'Rattled'}
            </m.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  const borderClass = isCritical
    ? 'border-crimson'
    : isElevated || isSelected
      ? 'border-tungsten'
      : 'border-border';

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-none border bg-well select-none ${SIZE_CLASSES[size]} ${borderClass}`}
    >
      <RiggedNoirSilhouette
        suspectId={suspect.id}
        isRattled={isCritical && !isBroken}
        isBroken={isBroken}
        isStage={false}
        isCritical={isCritical}
        isElevated={isElevated}
        reducedMotion
      />
    </div>
  );
}

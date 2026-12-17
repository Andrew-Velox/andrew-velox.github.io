'use client';

import { useEffect, useRef } from 'react';

const WIDTH = 26;
const HEIGHT = WIDTH * 116 / 80;
// The rear of the running cat inside its box, where the lightning comes from. The sprite (1536×1024) faces left
// and sits at the bottom of the box.
const REAR_X = WIDTH * 0.76;
const REAR_Y = HEIGHT - WIDTH * (1024 / 1536) * 0.2;
const CHASE_DELAY_MS = 500;
// How many times longer a dash takes. 1 is the normal speed; raised for now to look at the run closely.
const DASH_SLOWDOWN = 1;
const SLEEP_DELAY = 2000;
const SPARK_DURATION_MS = 200;
const TRAIL_FADE_MS = 600;
// The sleeping sprite (156×104) has 15px of empty space under the cat; it is shifted down by that much so the cat lies on the edge
// plus a little more, so it presses into the button's rounded top edge instead of hovering over it
const SLEEP_FEET = WIDTH * 15 / 156 + 2;
// The button the cat sleeps on until the visitor moves
const HOME_SELECTOR = '#overview a[href="/contact"]';
// How long, after loading, the cat keeps checking where the button has settled (the page lays out and eases in)
const HOME_SETTLE_MS = 3000;

export default function CursorFollower() {
    const sprite = useRef(null);
    const lightning = useRef(null);

    useEffect(() => {
        const pet = sprite.current;
        const enabled = matchMedia('(prefers-reduced-motion: no-preference)');
        let x = 0, y = 0, targetX = 0, targetY = 0;
        let frame = 0, sleepTimer = 0, facing = 1;
        let chaseTimer = 0;
        let leg = null;
        const bolt = lightning.current;
        const beam = bolt.querySelector('[data-beam]');
        const core = beam.querySelector('path');
        const forks = beam.querySelector('[data-forks]');
        const aperture = bolt.querySelector('clipPath rect');
        const impact = bolt.querySelector('[data-impact]');
        const tail = bolt.querySelector('mask rect');
        const gradient = bolt.querySelector('linearGradient');
        let fade, sweep, spark;
        // Until the visitor moves, the cat is asleep on the top edge of the Contact button, and stays with the button as the page scrolls
        let home = enabled.matches;
        let homeSettled = false;
        let homeFrame = 0;

        function settleHome() {
            if (!home) return;
            const button = document.querySelector(HOME_SELECTOR);
            const box = button?.getBoundingClientRect();
            if (!box || !box.width) {
                // Not on the page (yet): keep looking while it settles, and give up after that
                if (homeSettled) { leaveHome(); hide(); }
                return;
            }
            pet.hidden = box.bottom < 0 || box.top > innerHeight;
            x = targetX = box.left + box.width / 2 - WIDTH / 2;
            y = targetY = box.top - HEIGHT + SLEEP_FEET;
            facing = 1;
            place();
            showPose('sleep');
        }

        function watchHome() {
            const until = performance.now() + HOME_SETTLE_MS;
            const look = () => {
                settleHome();
                if (home && performance.now() < until) homeFrame = requestAnimationFrame(look);
                else homeSettled = true;
            };
            look();
        }

        function leaveHome() {
            if (!home) return;
            home = false;
            cancelAnimationFrame(homeFrame);
            window.removeEventListener('scroll', settleHome);
            window.removeEventListener('resize', settleHome);
        }

        function clearDash() {
            leg = null;
            fade?.cancel();
            sweep?.cancel();
            spark?.cancel();
            bolt.style.opacity = '0';
        }

        function launch(now) {
            const dx = targetX - x, dy = targetY - y;
            const length = Math.hypot(dx, dy);
            const tailLength = Math.min(180, Math.max(24, length * .7));
            leg = { x, y, dx, dy, length, tailLength, start: now, duration: Math.max(100, Math.min(450, length / 1.25)) * DASH_SLOWDOWN };
            sweep?.cancel();
            gradient.setAttribute('x2', tailLength);
            tail.parentNode.setAttribute('width', length + tailLength + 12);
            tail.setAttribute('width', length + tailLength + 12);
            if (Math.abs(dx) > 1) facing = dx < 0 ? 1 : -1;
            beam.setAttribute('transform', `translate(${x + rearX()} ${y + REAR_Y}) rotate(${Math.atan2(dy, dx) * 180 / Math.PI})`);
            let spine = 'M0 0', arcs = '';
            const count = Math.max(1, Math.ceil(length / 16));
            for (let i = 1; i <= count; i++) {
                const u = i * length / count;
                const v = i === count ? 0 : (Math.random() - 0.5) * 10;
                spine += ` L${u} ${v}`;
                if (i % 3 === 2) {
                    const side = i % 2 ? -1 : 1;
                    arcs += ` M${u} ${v} l -9 ${5 * side} 3 ${2 * side} -14 ${8 * side}`;
                }
            }
            core.setAttribute('d', spine);
            forks.setAttribute('d', arcs);
            fade?.cancel();
            spark?.cancel();
            bolt.style.opacity = '1';
        }

        function advanceDash(now) {
            if (!leg) launch(now);
            const t = Math.min(1, (now - leg.start) / leg.duration);
            const progress = 1 - (1 - t) ** 1.5;
            x = leg.x + leg.dx * progress;
            y = leg.y + leg.dy * progress;
            aperture.setAttribute('width', 3 + leg.length * progress);
            const tailStart = leg.length * progress - leg.tailLength;
            tail.style.transform = `translateX(${tailStart}px)`;
            place();
            if (t < 1) {
                frame = requestAnimationFrame(advanceDash);
                return;
            }
            impact.setAttribute('transform', `translate(${x + rearX()} ${y + REAR_Y})`);
            spark = impact.firstElementChild.animate([
                { opacity: 1, transform: 'scale(.3)' }, { opacity: 0, transform: 'scale(1.4)' }
            ], { duration: SPARK_DURATION_MS, easing: 'ease-out' });
            sweep = tail.animate([
                { transform: `translateX(${tailStart}px)` },
                { transform: `translateX(${leg.length + 5}px)` }
            ], { duration: TRAIL_FADE_MS, easing: 'ease-out', fill: 'forwards' });
            bolt.style.opacity = '0';
            fade = bolt.animate([{ opacity: 1 }, { opacity: 0 }], { duration: TRAIL_FADE_MS });
            leg = null;
            sit();
            scheduleDash();
        }

        function showPose(name) {
            if (pet.dataset.pose === name) return;
            pet.dataset.pose = name;
            pet.src = `/images/cat-cursor/cat-${name}.webp`;
        }

        // Mirrored when the cat runs to the right
        const rearX = () => (facing === 1 ? REAR_X : WIDTH - REAR_X);

        function place() {
            pet.style.transform = `translate3d(${x}px,${y}px,0) scaleX(${facing})`;
        }

        function sit() {
            frame = 0;
            facing = 1;
            place();
            showPose('sit');
            clearTimeout(sleepTimer);
            sleepTimer = window.setTimeout(() => showPose('sleep'), SLEEP_DELAY);
        }

        function hide() {
            leaveHome();
            clearDash();
            cancelAnimationFrame(frame);
            clearTimeout(chaseTimer);
            chaseTimer = 0;
            clearTimeout(sleepTimer);
            frame = 0;
            pet.hidden = true;
        }

        function park() {
            if (pet.hidden || (!frame && !chaseTimer && pet.dataset.pose !== 'startled')) return;
            cancelAnimationFrame(frame);
            clearTimeout(chaseTimer);
            chaseTimer = 0;
            clearDash();
            targetX = x;
            targetY = y;
            sit();
        }

        function onVisibilityChange() {
            if (document.hidden) park();
        }

        function scheduleDash() {
            if (frame || chaseTimer || Math.hypot(targetX - x, targetY - y) < 2) return;
            clearTimeout(sleepTimer);
            showPose('sit');
            chaseTimer = window.setTimeout(() => {
                chaseTimer = 0;
                if (Math.hypot(targetX - x, targetY - y) < 2) {
                    sit();
                    return;
                }
                showPose('dash');
                frame = requestAnimationFrame(advanceDash);
            }, CHASE_DELAY_MS);
        }

        // Mouse: trail just below the cursor. Touch is read from touch events, which keep coming while the page scrolls.
        function move(event) {
            if (event.pointerType !== 'mouse') return;
            follow(event.clientX, event.clientY, event.clientX + 12, event.clientY + 14);
        }

        // Touch: stay above the finger, so it isn't hidden under it
        function touch(event) {
            const finger = event.touches[0];
            if (finger) follow(finger.clientX, finger.clientY, finger.clientX + 12, finger.clientY - HEIGHT - 28, true);
        }

        function leave(event) {
            // Lifting a finger also fires pointerleave, and must not stop the chase
            if (event.pointerType === 'mouse') park();
        }

        function follow(pointX, pointY, toX, toY, isTouch = false) {
            leaveHome();
            if (!enabled.matches) return hide();
            if (!pet.hidden) {
                const bounds = pet.getBoundingClientRect();
                if (pointX >= bounds.left && pointX < bounds.right &&
                    pointY >= bounds.top && pointY < bounds.bottom) {
                    cancelAnimationFrame(frame);
                    clearTimeout(chaseTimer);
                    clearTimeout(sleepTimer);
                    frame = chaseTimer = 0;
                    facing = 1;
                    place();
                    clearDash();
                    showPose('startled');
                    // No pointer to move away on touch, so it settles by itself
                    if (isTouch) sleepTimer = window.setTimeout(sit, 900);
                    return;
                }
                if (pet.dataset.pose === 'startled') sit();
            }
            targetX = Math.max(0, Math.min(innerWidth - WIDTH, toX));
            targetY = Math.max(0, Math.min(innerHeight - HEIGHT, toY));
            if (pet.hidden) {
                pet.hidden = false;
                x = targetX;
                y = targetY;
                sit();
            } else {
                scheduleDash();
            }
        }

        document.addEventListener('pointermove', move, { passive: true });
        document.addEventListener('touchstart', touch, { passive: true });
        document.addEventListener('touchmove', touch, { passive: true });
        document.documentElement.addEventListener('pointerleave', leave);
        document.addEventListener('visibilitychange', onVisibilityChange);
        window.addEventListener('blur', park);
        enabled.addEventListener('change', hide);
        if (home) {
            window.addEventListener('scroll', settleHome, { passive: true });
            window.addEventListener('resize', settleHome);
            watchHome();
        }
        return () => {
            cancelAnimationFrame(homeFrame);
            window.removeEventListener('scroll', settleHome);
            window.removeEventListener('resize', settleHome);
            hide();
            document.removeEventListener('pointermove', move);
            document.removeEventListener('touchstart', touch);
            document.removeEventListener('touchmove', touch);
            document.documentElement.removeEventListener('pointerleave', leave);
            document.removeEventListener('visibilitychange', onVisibilityChange);
            window.removeEventListener('blur', park);
            enabled.removeEventListener('change', hide);
        };
    }, []);

    return (
        <>
        <svg ref={lightning} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[99] h-full w-full opacity-0">
            <defs>
                <clipPath id="zeni-bolt-reveal"><rect x="-3" y="-32" height="64" /></clipPath>
                <linearGradient id="zeni-tail-gradient" gradientUnits="userSpaceOnUse" x1="0" y1="0" y2="0">
                    <stop stopColor="white" stopOpacity="0" />
                    <stop offset="1" stopColor="white" />
                </linearGradient>
                <mask id="zeni-tail" maskUnits="userSpaceOnUse" x="-4" y="-32" height="64">
                    <rect y="-32" height="64" fill="url(#zeni-tail-gradient)" />
                </mask>
            </defs>
            <g data-beam="" fill="none" strokeLinecap="round" strokeLinejoin="round">
                <g clipPath="url(#zeni-bolt-reveal)" mask="url(#zeni-tail)">
                    <defs><path id="zeni-thunder-trail" /></defs>
                    <use href="#zeni-thunder-trail" stroke="#2878ff" strokeWidth="7" opacity=".35" />
                    <use href="#zeni-thunder-trail" stroke="#c4e2ff" strokeWidth="2.2" opacity="1" />
                    <path data-forks="" stroke="#72baff" strokeWidth="1.25" />
                </g>
            </g>
            <g data-impact="">
                <path d="M-5 0L-18 2 M4 -3L15 -13 M2 5L6 16 M-3 -4L-7 -12 M7 2L19 5"
                    opacity="0" fill="none" stroke="#c4e2ff" strokeWidth="1.8" strokeLinecap="round" />
            </g>
        </svg>
        <img ref={sprite} hidden aria-hidden="true" alt="" draggable={false} src="/images/cat-cursor/cat-sit.webp"
            style={{ width: WIDTH, height: HEIGHT }}
            className="pointer-events-none fixed top-0 left-0 z-[100] select-none object-contain object-bottom transition-none [image-rendering:pixelated]" />
        </>
    );
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const backToTop = document.getElementById('back-to-top');
if (backToTop) {
    const updateBackToTop = () => backToTop.classList.toggle('show', window.scrollY > 400);
    window.addEventListener('scroll', updateBackToTop, { passive: true });
    updateBackToTop();
    backToTop.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    });
}

// ============================================================
// 樱花背景动画 —— 盛开的樱花飘落：光标碰触时加速旋转
// ============================================================
(() => {
    interface Petal {
        x: number;
        y: number;
        r: number;
        fallSpeed: number;
        swayAmp: number;
        swaySpeed: number;
        rotSpeed: number;
        spinBoost: number;
        rotation: number;
        phase: number;
        t: number;
        color: string;
        alpha: number;
        isFlower: boolean;
    }

    // ---- 可调参数 ----
    const PINK = ['#ffc9d6', '#ffb7c5', '#ffa6b8', '#ff8fa3', '#f9a8c0'];
    const DEEP = '#e26b83';

    const canvas = document.createElement('canvas');
    canvas.id = 'petal-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let petals: Petal[] = [];
    let pointerX: number | undefined;
    let pointerY: number | undefined;

    const randomBetween = (min: number, max: number) => min + Math.random() * (max - min);

    function createPetal(): Petal {
        return {
            x: Math.random() * width,
            y: Math.random() * height,
            r: randomBetween(6, 14),
            fallSpeed: randomBetween(18, 55),
            swayAmp: randomBetween(20, 60),
            swaySpeed: randomBetween(0.5, 2.0),
            rotSpeed: randomBetween(0.2, 1.2),
            spinBoost: 0,
            rotation: 0,
            phase: Math.random() * Math.PI * 2,
            t: Math.random() * 100,
            color: PINK[Math.floor(Math.random() * PINK.length)],
            alpha: randomBetween(0.5, 0.85),
            isFlower: Math.random() < 0.3,
        };
    }

    function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        canvas.style.width = width + 'px';
        canvas.style.height = height + 'px';

        // 按视口面积调整花瓣数量
        const target = Math.min(45, Math.max(10, Math.floor((width * height) / 30000)));
        while (petals.length < target) petals.push(createPetal());
        if (petals.length > target) petals.length = target;
    }

    // 单瓣：盛开的泪滴形花瓣 + 径向渐变 + 叶脉
    function drawPetalShape(p: Petal) {
        const r = p.r;
        const grad = ctx.createRadialGradient(0, -r * 0.35, r * 0.15, 0, 0, r * 1.1);
        grad.addColorStop(0, p.color);
        grad.addColorStop(1, DEEP);
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.bezierCurveTo(r, -r * 0.6, r * 0.9, r * 0.4, 0, r);
        ctx.bezierCurveTo(-r * 0.9, r * 0.4, -r, -r * 0.6, 0, -r);
        ctx.closePath();
        ctx.fill();

        // 叶脉
        ctx.globalAlpha = p.alpha * 0.55;
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = Math.max(0.6, r * 0.08);
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.5);
        ctx.quadraticCurveTo(r * 0.25, 0, 0, r * 0.7);
        ctx.stroke();
        ctx.globalAlpha = 1;
    }

    // 整朵樱花：五瓣向外展开 + 暖色花心
    function drawFlower(p: Petal) {
        const offset = p.r * 0.55;
        for (let i = 0; i < 5; i++) {
            ctx.save();
            ctx.rotate((i * Math.PI * 2) / 5);
            ctx.translate(0, -offset);
            drawPetalShape(p);
            ctx.restore();
        }
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = '#ffd9b0';
        ctx.beginPath();
        ctx.arc(0, 0, p.r * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    }

    let last = 0;
    let animationId = 0;

    function frame(now: number) {
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.save();
        ctx.scale(dpr, dpr);

        for (const p of petals) {
            p.t += dt;

            // 光标碰触检测：范围内持续触发加速旋转
            if (pointerX !== undefined && pointerY !== undefined) {
                const dx = p.x - pointerX;
                const dy = p.y - pointerY;
                const threshold = Math.max(p.r * 3, 36);
                if (dx * dx + dy * dy <= threshold * threshold) {
                    p.spinBoost = 14 + Math.random() * 4;
                }
            }

            // 旋转加速指数衰减回常态
            p.spinBoost *= Math.exp(-1.5 * dt);
            p.rotation += (p.rotSpeed + p.spinBoost) * dt;

            // 飘落 + 左右摆动
            p.y += p.fallSpeed * dt;
            p.x += Math.sin(p.t * p.swaySpeed + p.phase) * p.swayAmp * dt;

            // 飘出屏幕后回到顶部
            if (p.y - p.r > height) {
                p.y = -p.r - Math.random() * 20;
                p.x = Math.random() * width;
            }
            if (p.x - p.r > width) p.x = -p.r;
            if (p.x + p.r < 0) p.x = width + p.r;

            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rotation);
            if (p.isFlower) drawFlower(p);
            else drawPetalShape(p);
            ctx.restore();
        }

        ctx.restore();
        animationId = requestAnimationFrame(frame);
    }

    // ---- 指针跟踪 ----
    function trackPointer(x: number, y: number) {
        pointerX = x;
        pointerY = y;
    }
    window.addEventListener('pointermove', (e) => trackPointer(e.clientX, e.clientY), { passive: true });
    window.addEventListener('pointerdown', (e) => trackPointer(e.clientX, e.clientY));
    document.addEventListener('pointerleave', () => {
        pointerX = undefined;
        pointerY = undefined;
    });
    window.addEventListener('blur', () => {
        pointerX = undefined;
        pointerY = undefined;
    });

    function syncAnimation() {
        if (document.hidden || reduceMotion.matches) {
            cancelAnimationFrame(animationId);
            animationId = 0;
            if (reduceMotion.matches && canvas.isConnected) {
                canvas.remove();
                canvas.width = canvas.height = 0;
            }
            return;
        }
        if (animationId) return;
        if (!canvas.isConnected) {
            document.body.appendChild(canvas);
            resize();
        }
        last = performance.now();
        animationId = requestAnimationFrame(frame);
    }

    window.addEventListener('resize', () => {
        if (canvas.isConnected) resize();
    });
    document.addEventListener('visibilitychange', syncAnimation);
    reduceMotion.addEventListener('change', syncAnimation);
    syncAnimation();
})();

// ============================================================
// 图片注解识别：以"图 N:"开头的标题视为图片注解，去掉左侧黑条
// ============================================================
(() => {
    document.querySelectorAll('.article-content h1, .article-content h2, .article-content h3, .article-content h4, .article-content h5').forEach(h => {
        if (/^图\s*[0-9０-９]/.test(h.textContent.trim())) {
            h.classList.add('caption-heading');
        }
    });
})();

// ============================================================
// 目录折叠：有子级的条目右侧显示灰色下箭头，点击展开/收起
// ============================================================
(() => {
    const nav = document.getElementById('TableOfContents');
    if (!nav) return;

    nav.querySelectorAll('li').forEach(li => {
        const sub = li.querySelector(':scope > ul');
        if (!sub) return;

        sub.classList.add('toc-sub');
        li.classList.add('has-sub');

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'toc-toggle';
        btn.title = '展开/收起';
        btn.setAttribute('aria-expanded', 'false');
        btn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const open = li.classList.toggle('toc-open');
            btn.setAttribute('aria-expanded', String(open));
        });

        const a = li.querySelector(':scope > a');
        // 箭头放在链接左侧
        if (a) {
            li.insertBefore(btn, a);
        } else {
            li.appendChild(btn);
        }
    });
})();

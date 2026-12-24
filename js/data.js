// CodeLand — داده‌های محتوایی پلتفرم توسعه‌دهندگان فارسی
// اسنیپت‌ها، چیت‌شیت‌ها، قالب‌های پلی‌گراند و مرجع‌های سریع

const CLData = {
  snippets: [
    // ---------- JavaScript (16) ----------
    { id: 'js-debounce', title: 'دیبونس (Debounce)', lang: 'javascript', tags: ['performance', 'events', 'utility'], desc: 'اجرای تابع را تا پایان مکث کاربر به تعویق می‌اندازد؛ عالی برای جست‌وجو و ری‌سایز.', code: `function debounce(fn, delay = 300) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

const onSearch = debounce((q) => console.log('search:', q), 400);
input.addEventListener('input', (e) => onSearch(e.target.value));` },
    { id: 'js-throttle', title: 'تراتل (Throttle)', lang: 'javascript', tags: ['performance', 'events', 'utility'], desc: 'تابع حداکثر یک‌بار در هر بازهٔ زمانی اجرا می‌شود؛ مناسب اسکرول و موس‌موو.', code: `function throttle(fn, limit = 200) {
  let waiting = false;
  return function (...args) {
    if (waiting) return;
    fn.apply(this, args);
    waiting = true;
    setTimeout(() => { waiting = false; }, limit);
  };
}

window.addEventListener('scroll', throttle(() => {
  console.log(window.scrollY);
}, 150));` },
    { id: 'js-deep-clone', title: 'کپی عمیق (Deep Clone)', lang: 'javascript', tags: ['object', 'utility'], desc: 'کپی کامل و مستقل از آبجکت‌های تودرتو با structuredClone داخلی مرورگر.', code: `const original = { user: { name: 'سارا', tags: ['js', 'css'] }, active: true };

// روش مدرن و سریع (مرورگر و Node 17+)
const copy = structuredClone(original);
copy.user.name = 'علی';
console.log(original.user.name); // سارا — دست‌نخورده ماند

// جایگزین قدیمی (فقط دادهٔ JSONی):
const copy2 = JSON.parse(JSON.stringify(original));` },
    { id: 'js-fetch-timeout', title: 'Fetch با تایم‌اوت', lang: 'javascript', tags: ['fetch', 'async', 'api'], desc: 'درخواست شبکه که اگر طول کشید، با AbortController لغو می‌شود.', code: `async function fetchWithTimeout(url, options = {}, timeout = 8000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally {
    clearTimeout(id);
  }
}

const data = await fetchWithTimeout('https://api.example.com/users');` },
    { id: 'js-group-by', title: 'گروه‌بندی آرایه (groupBy)', lang: 'javascript', tags: ['array', 'utility'], desc: 'آیتم‌های آرایه را بر اساس یک کلید در آبجکت گروه‌بندی می‌کند.', code: `function groupBy(arr, keyFn) {
  return arr.reduce((acc, item) => {
    const key = keyFn(item);
    (acc[key] ??= []).push(item);
    return acc;
  }, {});
}

const users = [
  { name: 'سارا', city: 'تهران' },
  { name: 'علی', city: 'مشهد' },
  { name: 'مریم', city: 'تهران' },
];
console.log(groupBy(users, (u) => u.city));
// { 'تهران': [سارا, مریم], 'مشهد': [علی] }` },
    { id: 'js-sleep', title: 'مکث با Promise (sleep)', lang: 'javascript', tags: ['async', 'promise'], desc: 'توقف async برای چند میلی‌ثانیه؛ برای تست و انیمیشن مرحله‌ای.', code: `const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function demo() {
  console.log('شروع');
  await sleep(1000);
  console.log('یک ثانیه گذشت');
}
demo();` },
    { id: 'js-retry', title: 'تلاش مجدد خودکار (Retry)', lang: 'javascript', tags: ['async', 'api', 'error-handling'], desc: 'تابع ناموفق را چند بار با فاصلهٔ افزایشی دوباره صدا می‌زند.', code: `async function retry(fn, times = 3, delay = 500) {
  let lastError;
  for (let i = 0; i < times; i++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      await new Promise((r) => setTimeout(r, delay * (i + 1)));
    }
  }
  throw lastError;
}

const data = await retry(() => fetch('/api/data').then((r) => r.json()));` },
    { id: 'js-unique', title: 'حذف تکراری‌های آرایه', lang: 'javascript', tags: ['array', 'set'], desc: 'مقادیر یکتا با Set؛ برای آبجکت‌ها بر اساس کلید یکتا می‌کند.', code: `const nums = [1, 2, 2, 3, 3, 3, 4];
const unique = [...new Set(nums)];
console.log(unique); // [1, 2, 3, 4]

// یکتاسازی آبجکت‌ها بر اساس id
const items = [{ id: 1 }, { id: 2 }, { id: 1 }];
const byId = [...new Map(items.map((i) => [i.id, i])).values()];
console.log(byId); // [{ id: 1 }, { id: 2 }]` },
    { id: 'js-format-number', title: 'فرمت عدد فارسی و پول', lang: 'javascript', tags: ['intl', 'number', 'persian'], desc: 'جداکنندهٔ هزارگان و ارقام فارسی با Intl.NumberFormat.', code: `const faNum = new Intl.NumberFormat('fa-IR');
console.log(faNum.format(1234567)); // ۱٬۲۳۴٬۵۶۷

const toman = new Intl.NumberFormat('fa-IR', {
  style: 'currency',
  currency: 'IRR',
  maximumFractionDigits: 0,
});
console.log(toman.format(250000));` },
    { id: 'js-format-date', title: 'تاریخ شمسی با Intl', lang: 'javascript', tags: ['intl', 'date', 'persian'], desc: 'نمایش تاریخ میلادی به صورت شمسی بدون هیچ کتابخانه‌ای.', code: `const fmt = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'full',
  timeStyle: 'short',
});
console.log(fmt.format(new Date()));
// مثلاً: چهارشنبه ۳ دی ۱۴۰۵، ۱۴:۳۰

const onlyDate = new Intl.DateTimeFormat('fa-IR-u-nu-latn');
console.log(onlyDate.format(new Date())); // 1405/10/3` },
    { id: 'js-local-storage', title: 'ذخیره‌سازی امن در localStorage', lang: 'javascript', tags: ['storage', 'browser'], desc: 'خواندن و نوشتن JSON با مدیریت خطا و مقدار پیش‌فرض.', code: `const storage = {
  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.warn('ذخیره‌سازی ممکن نشد', e);
    }
  },
  remove(key) { localStorage.removeItem(key); },
};

storage.set('theme', 'dark');
console.log(storage.get('theme', 'light'));` },
    { id: 'js-event-delegation', title: 'واگذاری رویداد (Event Delegation)', lang: 'javascript', tags: ['dom', 'events'], desc: 'یک شنونده روی والد به‌جای شنونده برای هر آیتم؛ برای لیست‌های پویا.', code: `const list = document.querySelector('#list');

list.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-action]');
  if (!btn) return;
  const id = btn.closest('li')?.dataset.id;
  if (btn.dataset.action === 'delete') console.log('حذف', id);
  if (btn.dataset.action === 'edit') console.log('ویرایش', id);
});` },
    { id: 'js-curry', title: 'کاری کردن تابع (Currying)', lang: 'javascript', tags: ['functional'], desc: 'تبدیل تابع چندآرگومانی به زنجیره‌ای از توابع تک‌آرگومانی.', code: `const add = (a) => (b) => a + b;
const add10 = add(10);
console.log(add10(5)); // 15

const log = (level) => (msg) => console.log('[' + level + ']', msg);
const error = log('ERROR');
error('اتصال قطع شد');` },
    { id: 'js-chunk', title: 'تکه‌تکه کردن آرایه (Chunk)', lang: 'javascript', tags: ['array', 'utility'], desc: 'آرایهٔ بزرگ را به دسته‌های هم‌اندازه تقسیم می‌کند.', code: `function chunk(arr, size) {
  const result = [];
  for (let i = 0; i < arr.length; i += size) {
    result.push(arr.slice(i, i + size));
  }
  return result;
}

console.log(chunk([1, 2, 3, 4, 5, 6, 7], 3));
// [[1,2,3], [4,5,6], [7]]` },
    { id: 'js-query-params', title: 'کار با پارامترهای URL', lang: 'javascript', tags: ['url', 'browser'], desc: 'خواندن و ساختن کوئری‌استرینگ با URLSearchParams.', code: `const params = new URLSearchParams(location.search);
const page = Number(params.get('page') ?? 1);
const query = params.get('q') ?? '';

const next = new URLSearchParams({ q: 'جاوااسکریپت', page: String(page + 1) });
console.log('?' + next.toString());` },
    { id: 'js-intersection', title: 'تشخیص دیده‌شدن عنصر (IntersectionObserver)', lang: 'javascript', tags: ['dom', 'scroll', 'performance'], desc: 'برای لود تنبل عکس و انیمیشن هنگام اسکرول، بدون شنوندهٔ scroll.', code: `const observer = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    }
  }
}, { threshold: 0.2 });

document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));` },

    // ---------- Python (10) ----------
    { id: 'py-dataclass', title: 'دیتاکلاس (dataclass)', lang: 'python', tags: ['dataclass', 'oop'], desc: 'کلاس داده‌ای با __init__ و __repr__ خودکار و تایپ مشخص.', code: `from dataclasses import dataclass, field

@dataclass
class User:
    name: str
    age: int
    tags: list[str] = field(default_factory=list)

    @property
    def is_adult(self) -> bool:
        return self.age >= 18

u = User("سارا", 24, ["python"])
print(u)            # User(name='سارا', age=24, tags=['python'])
print(u.is_adult)   # True` },
    { id: 'py-list-comp', title: 'لیست‌کامپرهنشن', lang: 'python', tags: ['list', 'comprehension'], desc: 'ساختن لیست جدید با فیلتر و تبدیل در یک خط خوانا.', code: `numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

squares_of_even = [n * n for n in numbers if n % 2 == 0]
print(squares_of_even)  # [4, 16, 36, 64, 100]

words = ["python", "js", "go", "rust"]
long_words = {w: len(w) for w in words if len(w) > 2}
print(long_words)  # {'python': 6, 'rust': 4}` },
    { id: 'py-read-json', title: 'خواندن و نوشتن JSON', lang: 'python', tags: ['json', 'file'], desc: 'کار با فایل JSON و پشتیبانی درست از متن فارسی (UTF-8).', code: `import json
from pathlib import Path

path = Path("data.json")
data = {"name": "احمدرضا", "skills": ["python", "javascript"]}

path.write_text(
    json.dumps(data, ensure_ascii=False, indent=2),
    encoding="utf-8",
)

loaded = json.loads(path.read_text(encoding="utf-8"))
print(loaded["name"])` },
    { id: 'py-decorator', title: 'دکوراتور زمان‌سنج', lang: 'python', tags: ['decorator', 'function'], desc: 'اندازه‌گیری زمان اجرای هر تابع با یک دکوراتور ساده.', code: `import time
from functools import wraps

def timer(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        start = time.perf_counter()
        result = func(*args, **kwargs)
        elapsed = time.perf_counter() - start
        print(f"{func.__name__} در {elapsed:.3f} ثانیه اجرا شد")
        return result
    return wrapper

@timer
def heavy():
    return sum(range(1_000_000))

print(heavy())` },
    { id: 'py-counter', title: 'شمارش فراوانی با Counter', lang: 'python', tags: ['collections', 'counter'], desc: 'پرکاربردترین کلمات یک متن را سریع پیدا می‌کند.', code: `from collections import Counter

text = "پایتون خوب است جاوااسکریپت هم خوب است پایتون سریع است"
words = text.split()
counts = Counter(words)

print(counts.most_common(3))
# [('است', 3), ('پایتون', 2), ('خوب', 2)]` },
    { id: 'py-context-manager', title: 'مدیریت فایل با with', lang: 'python', tags: ['file', 'context-manager'], desc: 'خواندن خط‌به‌خط فایل بزرگ بدون بارگذاری کامل در حافظه.', code: `from pathlib import Path

path = Path("log.txt")

with path.open(encoding="utf-8") as f:
    for line_number, line in enumerate(f, start=1):
        if "ERROR" in line:
            print(line_number, line.strip())` },
    { id: 'py-async-fetch', title: 'درخواست هم‌زمان با asyncio', lang: 'python', tags: ['asyncio', 'async'], desc: 'اجرای چند کار async به‌صورت هم‌زمان با gather.', code: `import asyncio

async def fetch(name: str, delay: float) -> str:
    await asyncio.sleep(delay)
    return f"{name} آماده شد"

async def main():
    results = await asyncio.gather(
        fetch("کاربر", 1.0),
        fetch("محصول", 0.5),
        fetch("سفارش", 0.8),
    )
    print(results)

asyncio.run(main())` },
    { id: 'py-groupby-dict', title: 'گروه‌بندی با defaultdict', lang: 'python', tags: ['collections', 'dict'], desc: 'گروه‌بندی رکوردها بر اساس کلید، بدون چک‌کردن وجود کلید.', code: `from collections import defaultdict

students = [
    ("سارا", "تهران"),
    ("علی", "مشهد"),
    ("مریم", "تهران"),
]

by_city = defaultdict(list)
for name, city in students:
    by_city[city].append(name)

print(dict(by_city))
# {'تهران': ['سارا', 'مریم'], 'مشهد': ['علی']}` },
    { id: 'py-pathlib', title: 'پیمایش فایل‌ها با pathlib', lang: 'python', tags: ['pathlib', 'file'], desc: 'پیدا کردن همهٔ فایل‌های پایتون یک پوشه به‌صورت بازگشتی.', code: `from pathlib import Path

root = Path("project")
py_files = sorted(root.rglob("*.py"))

for file in py_files:
    size_kb = file.stat().st_size / 1024
    print(f"{file} — {size_kb:.1f} KB")

print("مجموع:", len(py_files), "فایل")` },
    { id: 'py-try-except', title: 'مدیریت خطای درست', lang: 'python', tags: ['error-handling', 'exception'], desc: 'گرفتن خطای مشخص، پیام فارسی و بخش finally برای پاک‌سازی.', code: `def to_int(value: str) -> int | None:
    try:
        return int(value)
    except ValueError:
        print(f"«{value}» عدد معتبری نیست")
        return None
    finally:
        print("تلاش برای تبدیل تمام شد")

print(to_int("42"))    # 42
print(to_int("سلام"))  # None` },

    // ---------- CSS (8) ----------
    { id: 'css-center', title: 'وسط‌چین کامل با Flex و Grid', lang: 'css', tags: ['flexbox', 'grid', 'layout'], desc: 'سه روش مطمئن برای وسط‌چین افقی و عمودی یک عنصر.', code: `/* روش ۱: Flexbox */
.parent-flex {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
}

/* روش ۲: Grid — کوتاه‌ترین */
.parent-grid {
  display: grid;
  place-items: center;
  min-height: 100vh;
}` },
    { id: 'css-grid-layout', title: 'چیدمان صفحه با Grid', lang: 'css', tags: ['grid', 'layout'], desc: 'هدر، سایدبار، محتوا و فوتر با grid-template-areas.', code: `.layout {
  display: grid;
  min-height: 100vh;
  grid-template:
    "header header" 64px
    "sidebar main" 1fr
    "footer footer" 48px
    / 260px 1fr;
}
header { grid-area: header; }
aside  { grid-area: sidebar; }
main   { grid-area: main; }
footer { grid-area: footer; }

@media (max-width: 768px) {
  .layout {
    grid-template:
      "header" 64px
      "main" 1fr
      "footer" 48px
      / 1fr;
  }
  aside { display: none; }
}` },
    { id: 'css-responsive-cards', title: 'کارت‌های واکنش‌گرا بدون مدیا کوئری', lang: 'css', tags: ['grid', 'responsive'], desc: 'گرید خودکار با auto-fit و minmax که خودش ستون‌ها را تنظیم می‌کند.', code: `.cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 1rem;
}

.card {
  padding: 1.25rem;
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 8px 30px rgb(0 0 0 / 0.08);
}` },
    { id: 'css-dark-mode', title: 'حالت تاریک با متغیر CSS', lang: 'css', tags: ['variables', 'dark-mode', 'theme'], desc: 'تم روشن/تاریک با متغیرها و احترام به تنظیم سیستم کاربر.', code: `:root {
  --bg: #ffffff;
  --text: #1a1a2e;
  --accent: #6c5ce7;
}
[data-theme="dark"] {
  --bg: #12121c;
  --text: #f1f1f6;
  --accent: #a29bfe;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --bg: #12121c;
    --text: #f1f1f6;
  }
}
body {
  background: var(--bg);
  color: var(--text);
  transition: background 0.3s, color 0.3s;
}` },
    { id: 'css-truncate', title: 'برش متن طولانی با سه‌نقطه', lang: 'css', tags: ['text', 'ellipsis'], desc: 'برش تک‌خطی و چندخطی متن با line-clamp.', code: `/* تک‌خطی */
.truncate {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* چندخطی — حداکثر ۳ خط */
.clamp-3 {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}` },
    { id: 'css-sticky-header', title: 'هدر چسبان (Sticky)', lang: 'css', tags: ['position', 'header'], desc: 'هدر هنگام اسکرول بالای صفحه می‌ماند، بدون جاوااسکریپت.', code: `.site-header {
  position: sticky;
  top: 0;
  z-index: 100;
  backdrop-filter: blur(12px);
  background: rgb(255 255 255 / 0.8);
  border-bottom: 1px solid rgb(0 0 0 / 0.08);
}` },
    { id: 'css-smooth-scroll', title: 'اسکرول نرم و اسکرول‌بار سفارشی', lang: 'css', tags: ['scroll', 'ux'], desc: 'اسکرول نرم لنگرها با رعایت reduced-motion و اسکرول‌بار باریک.', code: `html {
  scroll-behavior: smooth;
  scroll-padding-top: 80px; /* فاصله از هدر چسبان */
}
@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
}

::-webkit-scrollbar { width: 10px; }
::-webkit-scrollbar-thumb {
  background: #b8b8cc;
  border-radius: 999px;
}` },
    { id: 'css-rtl', title: 'پشتیبانی درست از راست‌چین (RTL)', lang: 'css', tags: ['rtl', 'persian', 'logical-properties'], desc: 'استفاده از ویژگی‌های منطقی به‌جای left/right برای فارسی و انگلیسی هم‌زمان.', code: `/* به‌جای margin-left از margin-inline-start استفاده کنید */
.card {
  margin-inline-start: 1rem;
  padding-inline: 1.5rem;
  text-align: start;
  border-inline-start: 4px solid #6c5ce7;
}

[dir="rtl"] body {
  font-family: "Vazirmatn", Tahoma, sans-serif;
}` },

    // ---------- SQL (6) ----------
    { id: 'sql-joins', title: 'انواع JOIN', lang: 'sql', tags: ['join', 'query'], desc: 'تفاوت INNER و LEFT JOIN با مثال کاربران و سفارش‌ها.', code: `-- فقط کاربرانی که سفارش دارند
SELECT u.name, o.total
FROM users u
INNER JOIN orders o ON o.user_id = u.id;

-- همهٔ کاربران؛ بدون سفارش‌ها NULL می‌گیرند
SELECT u.name, COALESCE(SUM(o.total), 0) AS total_spent
FROM users u
LEFT JOIN orders o ON o.user_id = u.id
GROUP BY u.id, u.name
ORDER BY total_spent DESC;` },
    { id: 'sql-window', title: 'توابع پنجره‌ای (Window Functions)', lang: 'sql', tags: ['window', 'row-number', 'rank'], desc: 'رتبه‌بندی و شماره‌گذاری ردیف‌ها داخل هر گروه با ROW_NUMBER و RANK.', code: `-- سه محصول پرفروش هر دسته
SELECT *
FROM (
  SELECT
    category,
    name,
    sales,
    ROW_NUMBER() OVER (
      PARTITION BY category
      ORDER BY sales DESC
    ) AS rn
  FROM products
) ranked
WHERE rn <= 3;` },
    { id: 'sql-pagination', title: 'صفحه‌بندی درست', lang: 'sql', tags: ['pagination', 'limit'], desc: 'صفحه‌بندی با LIMIT/OFFSET و روش سریع‌تر keyset برای دادهٔ بزرگ.', code: `-- روش ساده: صفحهٔ ۳، هر صفحه ۲۰ آیتم
SELECT id, title, created_at
FROM posts
ORDER BY created_at DESC, id DESC
LIMIT 20 OFFSET 40;

-- روش keyset (سریع‌تر در صفحات عمیق):
SELECT id, title, created_at
FROM posts
WHERE (created_at, id) < ('2026-12-01', 1500)
ORDER BY created_at DESC, id DESC
LIMIT 20;` },
    { id: 'sql-upsert', title: 'درج یا به‌روزرسانی (UPSERT)', lang: 'sql', tags: ['upsert', 'postgres', 'insert'], desc: 'اگر رکورد بود آپدیت، نبود اینسرت — در PostgreSQL و MySQL.', code: `-- PostgreSQL
INSERT INTO settings (user_id, theme)
VALUES (42, 'dark')
ON CONFLICT (user_id)
DO UPDATE SET theme = EXCLUDED.theme;

-- MySQL
INSERT INTO settings (user_id, theme)
VALUES (42, 'dark')
ON DUPLICATE KEY UPDATE theme = VALUES(theme);` },
    { id: 'sql-cte', title: 'CTE برای کوئری خوانا', lang: 'sql', tags: ['cte', 'with'], desc: 'شکستن کوئری پیچیده به مراحل نام‌دار با WITH.', code: `WITH monthly AS (
  SELECT
    DATE_TRUNC('month', created_at) AS month,
    SUM(total) AS revenue
  FROM orders
  WHERE status = 'paid'
  GROUP BY 1
)
SELECT
  month,
  revenue,
  revenue - LAG(revenue) OVER (ORDER BY month) AS diff_from_prev
FROM monthly
ORDER BY month;` },
    { id: 'sql-duplicates', title: 'پیدا کردن رکوردهای تکراری', lang: 'sql', tags: ['group-by', 'having', 'cleanup'], desc: 'ایمیل‌های تکراری را با GROUP BY و HAVING پیدا می‌کند.', code: `SELECT email, COUNT(*) AS cnt
FROM users
GROUP BY email
HAVING COUNT(*) > 1
ORDER BY cnt DESC;

-- حذف تکراری‌ها و نگه‌داشتن قدیمی‌ترین (PostgreSQL)
DELETE FROM users a
USING users b
WHERE a.email = b.email
  AND a.id > b.id;` },

    // ---------- Git (5) ----------
    { id: 'git-undo', title: 'برگرداندن تغییرات (Undo)', lang: 'git', tags: ['undo', 'reset', 'revert'], desc: 'از لغو تغییرات فایل تا برگرداندن کامیت منتشرشده، هر سناریو یک دستور.', code: `# لغو تغییرات کامیت‌نشدهٔ یک فایل
git restore file.txt

# برگرداندن آخرین کامیت ولی نگه‌داشتن تغییرات (برای اصلاح)
git reset --soft HEAD~1

# حذف کامل آخرین کامیت و تغییراتش (خطرناک!)
git reset --hard HEAD~1

# برگرداندن امن کامیت منتشرشده با کامیت جدید
git revert HEAD` },
    { id: 'git-stash', title: 'کنار گذاشتن موقت تغییرات (Stash)', lang: 'git', tags: ['stash'], desc: 'تغییرات نیمه‌کاره را کنار بگذارید، کار فوری را انجام دهید و برگردید.', code: `git stash push -m "کار نیمه‌کاره روی فرم لاگین"
git stash list
git stash pop            # برگرداندن آخرین استش
git stash apply stash@{1}  # برگرداندن بدون حذف از لیست
git stash drop stash@{0}   # حذف یک استش` },
    { id: 'git-branch', title: 'کار با برنچ‌ها', lang: 'git', tags: ['branch', 'merge'], desc: 'ساخت، جابه‌جایی، مرج و حذف برنچ‌های فیچر.', code: `git switch -c feature/login   # ساخت و رفتن به برنچ جدید
git switch main               # برگشت به main
git merge feature/login       # مرج کردن فیچر
git branch -d feature/login   # حذف برنچ مرج‌شده
git branch -a                 # همهٔ برنچ‌ها (محلی + ریموت)` },
    { id: 'git-log', title: 'تاریخچهٔ خوانا (Log)', lang: 'git', tags: ['log', 'history'], desc: 'لاگ تک‌خطی گرافیکی و جست‌وجو در تاریخچهٔ کامیت‌ها.', code: `git log --oneline --graph --all --decorate -20
git log --author="Sara" --since="2 weeks ago"
git log -S "functionName" --oneline   # کجا این کد اضافه/حذف شد؟
git show HEAD~2                       # جزئیات یک کامیت مشخص` },
    { id: 'git-fix-commit', title: 'اصلاح آخرین کامیت', lang: 'git', tags: ['amend', 'commit'], desc: 'تغییر پیام یا اضافه‌کردن فایل جاافتاده به کامیت قبلی.', code: `# اصلاح پیام آخرین کامیت
git commit --amend -m "پیام درست و کامل"

# فایل جاافتاده را به همان کامیت اضافه کن
git add forgotten.js
git commit --amend --no-edit

# اگر قبلاً پوش کرده‌ای (فقط روی برنچ خودت):
git push --force-with-lease` },

    // ---------- HTML (4) ----------
    { id: 'html-semantic', title: 'اسکلت معنایی صفحه', lang: 'html', tags: ['semantic', 'seo', 'accessibility'], desc: 'ساختار درست HTML5 با header و main و article برای سئو و دسترسی‌پذیری.', code: `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>عنوان صفحه</title>
  <meta name="description" content="توضیح کوتاه صفحه برای موتور جست‌وجو">
</head>
<body>
  <header><nav aria-label="ناوبری اصلی">...</nav></header>
  <main>
    <article>
      <h1>تیتر اصلی</h1>
      <p>متن مقاله...</p>
    </article>
  </main>
  <footer>© ۱۴۰۵</footer>
</body>
</html>` },
    { id: 'html-form', title: 'فرم دسترس‌پذیر', lang: 'html', tags: ['form', 'accessibility'], desc: 'فرم با label درست، autocomplete و اعتبارسنجی داخلی مرورگر.', code: `<form action="/register" method="post">
  <label for="name">نام کامل</label>
  <input id="name" name="name" type="text"
         autocomplete="name" required>

  <label for="email">ایمیل</label>
  <input id="email" name="email" type="email"
         autocomplete="email" required
         placeholder="you@example.com">

  <label for="phone">موبایل</label>
  <input id="phone" name="phone" type="tel"
         autocomplete="tel" pattern="09[0-9]{9}"
         title="شماره موبایل ۱۱ رقمی با ۰۹ شروع شود">

  <button type="submit">ثبت‌نام</button>
</form>` },
    { id: 'html-picture', title: 'عکس واکنش‌گرا با picture', lang: 'html', tags: ['image', 'responsive', 'performance'], desc: 'لود سایز مناسب عکس برای هر صفحه و فرمت مدرن WebP با جایگزین.', code: `<picture>
  <source srcset="hero-1200.webp" media="(min-width: 1024px)" type="image/webp">
  <source srcset="hero-600.webp" type="image/webp">
  <img src="hero-600.jpg" alt="توضیح معنادار عکس"
       width="1200" height="630" loading="lazy" decoding="async">
</picture>` },
    { id: 'html-details', title: 'آکاردئون بدون جاوااسکریپت', lang: 'html', tags: ['details', 'accordion', 'no-js'], desc: 'بخش بازشوندهٔ بومی مرورگر با details و summary.', code: `<details>
  <summary>چطور ثبت‌نام کنم؟</summary>
  <p>روی دکمهٔ «ثبت‌نام» کلیک کنید و فرم را کامل کنید.</p>
</details>

<details open>
  <summary>این بخش از اول باز است</summary>
  <p>با ویژگی open مشخص می‌شود.</p>
</details>` },
  ],

  cheatsheets: {
    git: { titleFa: 'گیت', icon: '🌿', entries: [
      { cmd: 'git init', descFa: 'ساخت مخزن جدید در پوشهٔ فعلی' },
      { cmd: 'git clone <url>', descFa: 'کپی‌کردن مخزن ریموت روی سیستم' },
      { cmd: 'git status', descFa: 'وضعیت فایل‌های تغییرکرده و استیج‌شده' },
      { cmd: 'git add <file>', descFa: 'افزودن فایل به استیج' },
      { cmd: 'git add .', descFa: 'افزودن همهٔ تغییرات به استیج' },
      { cmd: 'git commit -m "msg"', descFa: 'ثبت کامیت با پیام' },
      { cmd: 'git push', descFa: 'ارسال کامیت‌ها به ریموت' },
      { cmd: 'git pull', descFa: 'دریافت و مرج آخرین تغییرات ریموت' },
      { cmd: 'git fetch', descFa: 'دریافت تغییرات ریموت بدون مرج' },
      { cmd: 'git branch', descFa: 'لیست برنچ‌های محلی' },
      { cmd: 'git switch -c <name>', descFa: 'ساخت برنچ جدید و رفتن به آن' },
      { cmd: 'git switch <name>', descFa: 'جابه‌جایی بین برنچ‌ها' },
      { cmd: 'git merge <branch>', descFa: 'مرج‌کردن برنچ در برنچ فعلی' },
      { cmd: 'git rebase <branch>', descFa: 'بازنشانی کامیت‌ها روی برنچ دیگر' },
      { cmd: 'git log --oneline', descFa: 'تاریخچهٔ کامیت‌ها در یک خط' },
      { cmd: 'git diff', descFa: 'نمایش تغییرات استیج‌نشده' },
      { cmd: 'git diff --staged', descFa: 'نمایش تغییرات استیج‌شده' },
      { cmd: 'git restore <file>', descFa: 'لغو تغییرات کامیت‌نشدهٔ فایل' },
      { cmd: 'git reset --soft HEAD~1', descFa: 'برگرداندن کامیت با نگه‌داشتن تغییرات' },
      { cmd: 'git revert HEAD', descFa: 'برگرداندن امن کامیت با کامیت جدید' },
      { cmd: 'git stash', descFa: 'کنارگذاشتن موقت تغییرات' },
      { cmd: 'git stash pop', descFa: 'برگرداندن تغییرات کنارگذاشته‌شده' },
      { cmd: 'git remote -v', descFa: 'نمایش آدرس مخزن‌های ریموت' },
      { cmd: 'git cherry-pick <hash>', descFa: 'آوردن یک کامیت مشخص به برنچ فعلی' },
    ] },
    linux: { titleFa: 'لینوکس', icon: '🐧', entries: [
      { cmd: 'ls -la', descFa: 'لیست فایل‌ها با جزئیات و فایل‌های مخفی' },
      { cmd: 'cd <dir>', descFa: 'رفتن به پوشه' },
      { cmd: 'pwd', descFa: 'نمایش مسیر پوشهٔ فعلی' },
      { cmd: 'mkdir -p a/b/c', descFa: 'ساخت پوشه‌های تودرتو' },
      { cmd: 'rm -rf <dir>', descFa: 'حذف بازگشتی پوشه (با احتیاط!)' },
      { cmd: 'cp -r src dst', descFa: 'کپی بازگشتی پوشه' },
      { cmd: 'mv old new', descFa: 'جابه‌جایی یا تغییر نام' },
      { cmd: 'cat file.txt', descFa: 'نمایش محتوای فایل' },
      { cmd: 'tail -f app.log', descFa: 'دنبال‌کردن زندهٔ انتهای فایل لاگ' },
      { cmd: 'grep -rn "text" .', descFa: 'جست‌وجوی متن در فایل‌ها با شمارهٔ خط' },
      { cmd: 'find . -name "*.js"', descFa: 'پیداکردن فایل بر اساس نام' },
      { cmd: 'chmod +x script.sh', descFa: 'دادن مجوز اجرا به فایل' },
      { cmd: 'chown user:group file', descFa: 'تغییر مالک فایل' },
      { cmd: 'ps aux', descFa: 'لیست همهٔ پروسه‌های در حال اجرا' },
      { cmd: 'kill -9 <pid>', descFa: 'بستن اجباری پروسه' },
      { cmd: 'df -h', descFa: 'فضای خالی دیسک' },
      { cmd: 'du -sh *', descFa: 'حجم هر پوشه در مسیر فعلی' },
      { cmd: 'free -h', descFa: 'وضعیت حافظهٔ RAM' },
      { cmd: 'curl -I https://example.com', descFa: 'فقط هدرهای پاسخ HTTP' },
      { cmd: 'wget <url>', descFa: 'دانلود فایل از اینترنت' },
      { cmd: 'tar -czf backup.tar.gz dir/', descFa: 'فشرده‌سازی پوشه در آرشیو' },
      { cmd: 'tar -xzf backup.tar.gz', descFa: 'استخراج آرشیو فشرده' },
      { cmd: 'ssh user@host', descFa: 'اتصال امن به سرور' },
      { cmd: 'history', descFa: 'تاریخچهٔ دستورهای اجراشده' },
    ] },
    javascript: { titleFa: 'جاوااسکریپت', icon: '🟨', entries: [
      { cmd: 'arr.map(x => x * 2)', descFa: 'تبدیل هر آیتم آرایه' },
      { cmd: 'arr.filter(x => x > 0)', descFa: 'فیلترکردن آیتم‌های آرایه' },
      { cmd: 'arr.reduce((a, b) => a + b, 0)', descFa: 'جمع‌کردن آرایه در یک مقدار' },
      { cmd: 'arr.find(x => x.id === 1)', descFa: 'پیداکردن اولین آیتم منطبق' },
      { cmd: 'arr.includes(value)', descFa: 'بررسی وجود مقدار در آرایه' },
      { cmd: 'arr.some(fn) / arr.every(fn)', descFa: 'بررسی شرط روی بعضی یا همهٔ آیتم‌ها' },
      { cmd: 'const {a, b = 1} = obj', descFa: 'دستراچرینگ آبجکت با مقدار پیش‌فرض' },
      { cmd: 'const [first, ...rest] = arr', descFa: 'دستراچرینگ آرایه و rest' },
      { cmd: '{ ...obj, key: value }', descFa: 'کپی آبجکت با تغییر یک کلید' },
      { cmd: 'obj?.a?.b ?? fallback', descFa: 'دسترسی امن و مقدار جایگزین' },
      { cmd: 'Object.keys(obj)', descFa: 'کلیدهای آبجکت به‌صورت آرایه' },
      { cmd: 'Object.entries(obj)', descFa: 'جفت‌های کلید-مقدار آبجکت' },
      { cmd: 'Promise.all([p1, p2])', descFa: 'اجرای موازی چند Promise' },
      { cmd: 'await fetch(url).then(r => r.json())', descFa: 'گرفتن JSON از API' },
      { cmd: 'setTimeout(fn, 1000)', descFa: 'اجرای تابع بعد از یک ثانیه' },
      { cmd: 'JSON.parse(str) / JSON.stringify(obj)', descFa: 'تبدیل بین متن JSON و آبجکت' },
      { cmd: 'new Map() / new Set()', descFa: 'ساختار دادهٔ نگاشت و مجموعهٔ یکتا' },
      { cmd: 'str.trim().toLowerCase()', descFa: 'حذف فاصله‌های اضافه و کوچک‌کردن حروف' },
      { cmd: 'str.split(",") / arr.join(",")', descFa: 'تبدیل رشته و آرایه به یکدیگر' },
      { cmd: 'Number("42") / String(42)', descFa: 'تبدیل نوع عدد و رشته' },
      { cmd: 'Math.max(...arr)', descFa: 'بزرگ‌ترین مقدار آرایه' },
      { cmd: 'document.querySelector(".cls")', descFa: 'انتخاب اولین عنصر منطبق در DOM' },
      { cmd: 'el.addEventListener("click", fn)', descFa: 'شنیدن رویداد کلیک' },
      { cmd: 'localStorage.setItem(k, v)', descFa: 'ذخیرهٔ دائمی در مرورگر' },
    ] },
    python: { titleFa: 'پایتون', icon: '🐍', entries: [
      { cmd: 'print(f"سلام {name}")', descFa: 'چاپ با f-string' },
      { cmd: '[x*x for x in nums if x > 0]', descFa: 'لیست‌کامپرهنشن با فیلتر' },
      { cmd: '{k: v for k, v in items}', descFa: 'دیکشنری‌کامپرهنشن' },
      { cmd: 'len(arr) / sum(arr) / max(arr)', descFa: 'طول، مجموع و بیشینهٔ لیست' },
      { cmd: 'sorted(arr, key=lambda x: x.age)', descFa: 'مرتب‌سازی با کلید سفارشی' },
      { cmd: 'enumerate(arr, start=1)', descFa: 'پیمایش همراه با شماره' },
      { cmd: 'zip(a, b)', descFa: 'پیمایش هم‌زمان دو لیست' },
      { cmd: 'dict.get(key, default)', descFa: 'خواندن امن از دیکشنری' },
      { cmd: 'str.strip().lower()', descFa: 'پاک‌سازی و کوچک‌کردن رشته' },
      { cmd: '",".join(parts) / s.split(",")', descFa: 'تبدیل رشته و لیست' },
      { cmd: 'with open("f.txt") as f:', descFa: 'بازکردن امن فایل' },
      { cmd: 'try: ... except ValueError:', descFa: 'مدیریت خطای مشخص' },
      { cmd: 'def fn(a, b=1, *args, **kwargs):', descFa: 'تعریف تابع با آرگومان‌های انعطاف‌پذیر' },
      { cmd: 'lambda x: x * 2', descFa: 'تابع بی‌نام تک‌خطی' },
      { cmd: 'isinstance(x, int)', descFa: 'بررسی نوع مقدار' },
      { cmd: 'int("42") / float("3.14") / str(42)', descFa: 'تبدیل نوع' },
      { cmd: 'from pathlib import Path', descFa: 'کار مدرن با مسیر فایل‌ها' },
      { cmd: 'import json; json.loads(s)', descFa: 'پارس‌کردن JSON' },
      { cmd: 'pip install requests', descFa: 'نصب پکیج از PyPI' },
      { cmd: 'python -m venv .venv', descFa: 'ساخت محیط مجازی' },
      { cmd: 'if __name__ == "__main__":', descFa: 'اجرای مستقیم فایل، نه هنگام ایمپورت' },
      { cmd: 'a, b = b, a', descFa: 'جابه‌جایی دو متغیر بدون متغیر موقت' },
    ] },
    css: { titleFa: 'سی‌اس‌اس', icon: '🎨', entries: [
      { cmd: 'display: flex; gap: 1rem;', descFa: 'چیدمان فلکس با فاصله بین آیتم‌ها' },
      { cmd: 'justify-content: space-between;', descFa: 'پخش آیتم‌ها در محور اصلی فلکس' },
      { cmd: 'align-items: center;', descFa: 'وسط‌چین در محور فرعی فلکس' },
      { cmd: 'display: grid; place-items: center;', descFa: 'وسط‌چین کامل با گرید' },
      { cmd: 'grid-template-columns: repeat(3, 1fr);', descFa: 'گرید سه‌ستونهٔ هم‌اندازه' },
      { cmd: 'position: sticky; top: 0;', descFa: 'عنصر چسبان هنگام اسکرول' },
      { cmd: 'position: absolute; inset: 0;', descFa: 'پوشاندن کامل والدِ relative' },
      { cmd: 'margin-inline: auto;', descFa: 'وسط‌چین افقی بلوک' },
      { cmd: 'max-width: 1200px; width: 100%;', descFa: 'عرض واکنش‌گرا با سقف مشخص' },
      { cmd: 'font-size: clamp(1rem, 2.5vw, 2rem);', descFa: 'اندازهٔ فونت سیال با سقف و کف' },
      { cmd: 'color: var(--accent);', descFa: 'استفاده از متغیر CSS' },
      { cmd: 'transition: all 0.3s ease;', descFa: 'انیمیشن نرم تغییر ویژگی‌ها' },
      { cmd: 'transform: translateY(-4px);', descFa: 'جابه‌جایی عنصر بدون تغییر چیدمان' },
      { cmd: 'box-shadow: 0 8px 30px rgb(0 0 0 / .1);', descFa: 'سایهٔ نرم کارت' },
      { cmd: 'border-radius: 999px;', descFa: 'گوشه‌های کاملاً گرد (قرصی)' },
      { cmd: 'overflow: hidden; text-overflow: ellipsis;', descFa: 'برش متن اضافه با سه‌نقطه' },
      { cmd: 'aspect-ratio: 16 / 9;', descFa: 'حفظ نسبت ابعاد عنصر' },
      { cmd: 'object-fit: cover;', descFa: 'پرکردن قاب عکس بدون کشیدگی' },
      { cmd: '@media (max-width: 768px) { }', descFa: 'استایل مخصوص موبایل و تبلت' },
      { cmd: 'z-index: 100;', descFa: 'ترتیب لایه‌بندی عناصر روی هم' },
      { cmd: 'cursor: pointer;', descFa: 'نشانگر دست روی عنصر قابل کلیک' },
      { cmd: 'user-select: none;', descFa: 'جلوگیری از انتخاب متن' },
    ] },
    sql: { titleFa: 'اس‌کیو‌ال', icon: '🗄️', entries: [
      { cmd: 'SELECT * FROM users;', descFa: 'خواندن همهٔ ستون‌ها و ردیف‌ها' },
      { cmd: 'WHERE age >= 18 AND city = \'تهران\'', descFa: 'فیلترکردن ردیف‌ها' },
      { cmd: 'ORDER BY created_at DESC', descFa: 'مرتب‌سازی نزولی بر اساس تاریخ' },
      { cmd: 'LIMIT 10 OFFSET 20', descFa: 'صفحه‌بندی نتایج' },
      { cmd: 'INSERT INTO t (a, b) VALUES (1, 2);', descFa: 'درج رکورد جدید' },
      { cmd: 'UPDATE t SET a = 1 WHERE id = 5;', descFa: 'به‌روزرسانی رکورد (WHERE را فراموش نکنید!)' },
      { cmd: 'DELETE FROM t WHERE id = 5;', descFa: 'حذف رکورد مشخص' },
      { cmd: 'COUNT(*) / SUM(x) / AVG(x)', descFa: 'توابع تجمیعی شمارش، مجموع، میانگین' },
      { cmd: 'GROUP BY city HAVING COUNT(*) > 5', descFa: 'گروه‌بندی و فیلتر روی گروه' },
      { cmd: 'INNER JOIN b ON b.a_id = a.id', descFa: 'اتصال فقط ردیف‌های منطبق' },
      { cmd: 'LEFT JOIN b ON b.a_id = a.id', descFa: 'همهٔ ردیف‌های چپ، حتی بدون انطباق' },
      { cmd: 'WHERE name LIKE \'%علی%\'', descFa: 'جست‌وجوی متنی با الگو' },
      { cmd: 'WHERE id IN (1, 2, 3)', descFa: 'عضویت در مجموعه‌ای از مقادیر' },
      { cmd: 'WHERE deleted_at IS NULL', descFa: 'بررسی خالی‌بودن مقدار' },
      { cmd: 'COALESCE(x, 0)', descFa: 'جایگزینی NULL با مقدار پیش‌فرض' },
      { cmd: 'CASE WHEN x > 0 THEN \'مثبت\' END', descFa: 'شرط داخل کوئری' },
      { cmd: 'CREATE INDEX idx ON t (col);', descFa: 'ساخت ایندکس برای سرعت جست‌وجو' },
      { cmd: 'ALTER TABLE t ADD COLUMN c INT;', descFa: 'افزودن ستون به جدول' },
      { cmd: 'BEGIN; ... COMMIT;', descFa: 'تراکنش: همه یا هیچ' },
      { cmd: 'SELECT DISTINCT city FROM users;', descFa: 'مقادیر یکتای یک ستون' },
      { cmd: 'WITH cte AS (...) SELECT ...', descFa: 'کوئری مرحله‌ای خوانا (CTE)' },
    ] },
    docker: { titleFa: 'داکر', icon: '🐳', entries: [
      { cmd: 'docker build -t myapp .', descFa: 'ساخت ایمیج از Dockerfile' },
      { cmd: 'docker run -p 8080:80 myapp', descFa: 'اجرای کانتینر با نگاشت پورت' },
      { cmd: 'docker run -d --name web nginx', descFa: 'اجرای پس‌زمینه با نام مشخص' },
      { cmd: 'docker ps', descFa: 'کانتینرهای در حال اجرا' },
      { cmd: 'docker ps -a', descFa: 'همهٔ کانتینرها، حتی متوقف‌شده' },
      { cmd: 'docker images', descFa: 'لیست ایمیج‌های محلی' },
      { cmd: 'docker stop <id>', descFa: 'توقف کانتینر' },
      { cmd: 'docker rm <id>', descFa: 'حذف کانتینر متوقف‌شده' },
      { cmd: 'docker rmi <image>', descFa: 'حذف ایمیج' },
      { cmd: 'docker logs -f <id>', descFa: 'دنبال‌کردن زندهٔ لاگ کانتینر' },
      { cmd: 'docker exec -it <id> sh', descFa: 'ورود به شل داخل کانتینر' },
      { cmd: 'docker pull postgres:16', descFa: 'دانلود ایمیج از رجیستری' },
      { cmd: 'docker push user/myapp:latest', descFa: 'ارسال ایمیج به رجیستری' },
      { cmd: 'docker volume ls', descFa: 'لیست والیوم‌های ذخیره‌سازی' },
      { cmd: 'docker network ls', descFa: 'لیست شبکه‌های داکر' },
      { cmd: 'docker compose up -d', descFa: 'اجرای سرویس‌های compose در پس‌زمینه' },
      { cmd: 'docker compose down', descFa: 'توقف و حذف سرویس‌های compose' },
      { cmd: 'docker compose logs -f', descFa: 'لاگ همهٔ سرویس‌های compose' },
      { cmd: 'docker system prune -a', descFa: 'پاک‌سازی ایمیج و کانتینر بلااستفاده' },
      { cmd: 'docker inspect <id>', descFa: 'جزئیات کامل کانتینر یا ایمیج' },
      { cmd: 'docker run -e KEY=value myapp', descFa: 'دادن متغیر محیطی به کانتینر' },
      { cmd: 'docker run -v ./data:/app/data myapp', descFa: 'اتصال پوشهٔ میزبان به کانتینر' },
    ] },
    regex: { titleFa: 'عبارات منظم', icon: '🔍', entries: [
      { cmd: '.', descFa: 'هر کاراکتری به‌جز خط جدید' },
      { cmd: '\\d / \\D', descFa: 'رقم / غیررقم' },
      { cmd: '\\w / \\W', descFa: 'حرف، رقم یا زیرخط / غیر آن' },
      { cmd: '\\s / \\S', descFa: 'فاصله (اسپیس، تب) / غیرفاصله' },
      { cmd: '^abc', descFa: 'شروع رشته با abc' },
      { cmd: 'abc$', descFa: 'پایان رشته با abc' },
      { cmd: 'a* / a+ / a?', descFa: 'صفر یا بیشتر / یک یا بیشتر / صفر یا یک' },
      { cmd: 'a{2,4}', descFa: 'بین ۲ تا ۴ تکرار' },
      { cmd: '[a-z] / [^a-z]', descFa: 'بازهٔ حروف کوچک / نقیض آن' },
      { cmd: '(ab|cd)', descFa: 'گروه و انتخاب بین دو گزینه' },
      { cmd: '(?<name>\\d+)', descFa: 'گروه نام‌دار برای استخراج' },
      { cmd: '\\bword\\b', descFa: 'کلمهٔ کامل، نه بخشی از کلمهٔ دیگر' },
      { cmd: 'a.*?b', descFa: 'تطابق تنبل (کوتاه‌ترین ممکن)' },
      { cmd: '(?:abc)+', descFa: 'گروه بدون ثبت (non-capturing)' },
      { cmd: 'x(?=y)', descFa: 'نگاه‌به‌جلو: x فقط اگر بعدش y باشد' },
      { cmd: 'x(?!y)', descFa: 'نگاه‌به‌جلو منفی: x بدون y بعد از آن' },
      { cmd: '(?<=x)y', descFa: 'نگاه‌به‌عقب: y فقط اگر قبلش x باشد' },
      { cmd: '/pattern/i', descFa: 'پرچم i: بی‌تفاوت به بزرگی حروف' },
      { cmd: '/pattern/g', descFa: 'پرچم g: همهٔ تطابق‌ها، نه فقط اولی' },
      { cmd: '/pattern/m', descFa: 'پرچم m: ^ و $ برای هر خط' },
      { cmd: '\\.', descFa: 'نقطهٔ واقعی (اسکیپ‌کردن کاراکتر خاص)' },
      { cmd: '[\\u0600-\\u06FF]', descFa: 'بازهٔ کاراکترهای فارسی و عربی' },
    ] },
  },

  templates: [
    {
      id: 'counter', titleFa: 'شمارنده',
      html: `<main class="box">
  <h1>شمارنده</h1>
  <p id="value">۰</p>
  <div class="row">
    <button id="dec">− کم کن</button>
    <button id="reset">از اول</button>
    <button id="inc">+ زیاد کن</button>
  </div>
</main>`,
      css: `body { font-family: Tahoma, sans-serif; direction: rtl; display: grid; place-items: center; min-height: 100vh; margin: 0; background: #f4f4fb; }
.box { text-align: center; background: #fff; padding: 2rem 3rem; border-radius: 20px; box-shadow: 0 12px 40px rgb(0 0 0 / .1); }
#value { font-size: 4rem; font-weight: bold; margin: 1rem 0; color: #6c5ce7; }
.row { display: flex; gap: .5rem; }
button { padding: .6rem 1.2rem; border: 0; border-radius: 10px; background: #6c5ce7; color: #fff; cursor: pointer; font-size: 1rem; }
button:hover { background: #5848c2; }`,
      js: `let count = 0;
const value = document.getElementById('value');
const fa = new Intl.NumberFormat('fa-IR');
function render() { value.textContent = fa.format(count); }
document.getElementById('inc').onclick = () => { count++; render(); };
document.getElementById('dec').onclick = () => { count--; render(); };
document.getElementById('reset').onclick = () => { count = 0; render(); };
render();`,
    },
    {
      id: 'todo', titleFa: 'لیست کارها',
      html: `<main class="box">
  <h1>کارهای امروز</h1>
  <form id="form">
    <input id="input" placeholder="کار جدید..." autocomplete="off">
    <button>افزودن</button>
  </form>
  <ul id="list"></ul>
  <p id="empty">هنوز کاری ثبت نشده است.</p>
</main>`,
      css: `body { font-family: Tahoma, sans-serif; direction: rtl; background: #f4f4fb; margin: 0; padding: 2rem 1rem; }
.box { max-width: 480px; margin: auto; background: #fff; border-radius: 20px; padding: 1.5rem; box-shadow: 0 12px 40px rgb(0 0 0 / .1); }
form { display: flex; gap: .5rem; }
input { flex: 1; padding: .7rem; border: 2px solid #ddd; border-radius: 10px; font-size: 1rem; }
button { padding: .7rem 1.2rem; border: 0; border-radius: 10px; background: #6c5ce7; color: #fff; cursor: pointer; }
ul { list-style: none; padding: 0; }
li { display: flex; align-items: center; gap: .6rem; padding: .7rem .4rem; border-bottom: 1px solid #eee; }
li span { flex: 1; }
li.done span { text-decoration: line-through; color: #999; }
li button { background: #ffe3e3; color: #c0392b; padding: .3rem .7rem; }
#empty { color: #888; text-align: center; }`,
      js: `const form = document.getElementById('form');
const input = document.getElementById('input');
const list = document.getElementById('list');
const empty = document.getElementById('empty');
let todos = JSON.parse(localStorage.getItem('cl-todos') || '[]');

function save() { localStorage.setItem('cl-todos', JSON.stringify(todos)); }
function render() {
  list.innerHTML = '';
  empty.style.display = todos.length ? 'none' : 'block';
  todos.forEach(function (todo, i) {
    const li = document.createElement('li');
    if (todo.done) li.className = 'done';
    const check = document.createElement('input');
    check.type = 'checkbox'; check.checked = todo.done;
    check.onchange = function () { todos[i].done = check.checked; save(); render(); };
    const span = document.createElement('span');
    span.textContent = todo.text;
    const del = document.createElement('button');
    del.textContent = 'حذف';
    del.onclick = function () { todos.splice(i, 1); save(); render(); };
    li.append(check, span, del);
    list.appendChild(li);
  });
}
form.onsubmit = function (e) {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  todos.push({ text: text, done: false });
  input.value = ''; save(); render();
};
render();`,
    },
    {
      id: 'canvas-balls', titleFa: 'انیمیشن توپ‌های جهنده (Canvas)',
      html: `<main>
  <h1>توپ‌های جهنده</h1>
  <canvas id="canvas" width="640" height="400"></canvas>
  <p>روی بوم کلیک کنید تا توپ جدید ساخته شود.</p>
</main>`,
      css: `body { font-family: Tahoma, sans-serif; direction: rtl; text-align: center; background: #12121c; color: #f1f1f6; margin: 0; padding: 1.5rem; }
canvas { background: #1c1c2e; border-radius: 16px; max-width: 100%; cursor: pointer; }`,
      js: `const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const colors = ['#6c5ce7', '#00b894', '#fdcb6e', '#e17055', '#0984e3', '#e84393'];
const balls = [];

function addBall(x, y) {
  balls.push({
    x: x, y: y,
    vx: (Math.random() - 0.5) * 8,
    vy: (Math.random() - 0.5) * 8,
    r: 12 + Math.random() * 22,
    color: colors[Math.floor(Math.random() * colors.length)],
  });
}
for (let i = 0; i < 12; i++) {
  addBall(Math.random() * canvas.width, Math.random() * canvas.height);
}
canvas.addEventListener('click', function (e) {
  const rect = canvas.getBoundingClientRect();
  addBall(e.clientX - rect.left, e.clientY - rect.top);
});

function tick() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (const b of balls) {
    b.x += b.vx; b.y += b.vy;
    if (b.x < b.r || b.x > canvas.width - b.r) b.vx *= -1;
    if (b.y < b.r || b.y > canvas.height - b.r) b.vy *= -1;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fillStyle = b.color;
    ctx.fill();
  }
  requestAnimationFrame(tick);
}
tick();`,
    },
    {
      id: 'fetch-demo', titleFa: 'دریافت داده از API',
      html: `<main class="box">
  <h1>کاربران (JSONPlaceholder)</h1>
  <button id="load">بارگذاری کاربران</button>
  <p id="status">برای شروع روی دکمه کلیک کنید.</p>
  <ul id="users"></ul>
</main>`,
      css: `body { font-family: Tahoma, sans-serif; direction: rtl; background: #f4f4fb; margin: 0; padding: 2rem 1rem; }
.box { max-width: 560px; margin: auto; background: #fff; border-radius: 20px; padding: 1.5rem; box-shadow: 0 12px 40px rgb(0 0 0 / .1); }
button { padding: .7rem 1.4rem; border: 0; border-radius: 10px; background: #6c5ce7; color: #fff; cursor: pointer; font-size: 1rem; }
button:disabled { opacity: .5; cursor: wait; }
#status { color: #666; }
ul { list-style: none; padding: 0; }
li { padding: .8rem; border-bottom: 1px solid #eee; }
li small { color: #888; display: block; direction: ltr; text-align: left; }`,
      js: `const btn = document.getElementById('load');
const status = document.getElementById('status');
const list = document.getElementById('users');

btn.onclick = async function () {
  btn.disabled = true;
  status.textContent = 'در حال بارگذاری...';
  list.innerHTML = '';
  try {
    const res = await fetch('https://jsonplaceholder.typicode.com/users');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const users = await res.json();
    status.textContent = users.length + ' کاربر بارگذاری شد.';
    for (const user of users) {
      const li = document.createElement('li');
      const name = document.createElement('strong');
      name.textContent = user.name;
      const email = document.createElement('small');
      email.textContent = user.email;
      li.append(name, email);
      list.appendChild(li);
    }
  } catch (err) {
    status.textContent = 'اتصال به سرور ممکن نشد. اینترنت را بررسی کنید و دوباره تلاش کنید. (' + err.message + ')';
  } finally {
    btn.disabled = false;
  }
};`,
    },
    {
      id: 'form-validation', titleFa: 'اعتبارسنجی فرم',
      html: `<main class="box">
  <h1>ثبت‌نام</h1>
  <form id="form" novalidate>
    <label>نام کامل
      <input id="name" placeholder="مثلاً سارا محمدی">
      <small class="error" id="err-name"></small>
    </label>
    <label>ایمیل
      <input id="email" type="email" placeholder="you@example.com" dir="ltr">
      <small class="error" id="err-email"></small>
    </label>
    <label>رمز عبور
      <input id="password" type="password" placeholder="حداقل ۸ کاراکتر">
      <small class="error" id="err-password"></small>
    </label>
    <button>ثبت‌نام</button>
    <p id="success"></p>
  </form>
</main>`,
      css: `body { font-family: Tahoma, sans-serif; direction: rtl; background: #f4f4fb; margin: 0; padding: 2rem 1rem; }
.box { max-width: 420px; margin: auto; background: #fff; border-radius: 20px; padding: 1.5rem; box-shadow: 0 12px 40px rgb(0 0 0 / .1); }
label { display: block; margin-bottom: 1rem; font-weight: bold; }
input { width: 100%; box-sizing: border-box; margin-top: .4rem; padding: .7rem; border: 2px solid #ddd; border-radius: 10px; font-size: 1rem; }
input.invalid { border-color: #e74c3c; }
.error { color: #e74c3c; font-weight: normal; min-height: 1em; display: block; margin-top: .3rem; }
button { width: 100%; padding: .8rem; border: 0; border-radius: 10px; background: #6c5ce7; color: #fff; font-size: 1rem; cursor: pointer; }
#success { color: #00b894; text-align: center; font-weight: bold; }`,
      js: `const form = document.getElementById('form');
const fields = {
  name: {
    el: document.getElementById('name'),
    err: document.getElementById('err-name'),
    check: function (v) { return v.trim().length >= 3 || 'نام باید حداقل ۳ حرف باشد.'; },
  },
  email: {
    el: document.getElementById('email'),
    err: document.getElementById('err-email'),
    check: function (v) { return /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(v) || 'ایمیل معتبر وارد کنید.'; },
  },
  password: {
    el: document.getElementById('password'),
    err: document.getElementById('err-password'),
    check: function (v) { return v.length >= 8 || 'رمز عبور باید حداقل ۸ کاراکتر باشد.'; },
  },
};

function validate(field) {
  const result = field.check(field.el.value);
  const ok = result === true;
  field.err.textContent = ok ? '' : result;
  field.el.classList.toggle('invalid', !ok);
  return ok;
}
Object.values(fields).forEach(function (f) {
  f.el.addEventListener('input', function () { validate(f); });
});
form.onsubmit = function (e) {
  e.preventDefault();
  const allOk = Object.values(fields).map(validate).every(Boolean);
  document.getElementById('success').textContent =
    allOk ? 'ثبت‌نام با موفقیت انجام شد! خوش آمدید ' + fields.name.el.value.trim() : '';
};`,
    },
    {
      id: 'dark-hero', titleFa: 'هیروی تاریک لندینگ',
      html: `<header class="nav">
  <strong>کدلند</strong>
  <nav><a href="#">آموزش</a><a href="#">تمرین</a><a href="#">جامعه</a></nav>
</header>
<section class="hero">
  <h1>برنامه‌نویسی را<br><span>فارسی و عملی</span> یاد بگیر</h1>
  <p>درس‌های کوتاه، تمرین تعاملی و پروژه‌های واقعی؛ از صفر تا ورود به بازار کار.</p>
  <div class="actions">
    <a class="btn primary" href="#">شروع رایگان</a>
    <a class="btn" href="#">مشاهدهٔ دوره‌ها</a>
  </div>
</section>`,
      css: `* { box-sizing: border-box; }
body { font-family: Tahoma, sans-serif; direction: rtl; margin: 0; background: #0e0e1a; color: #f1f1f6; }
.nav { display: flex; justify-content: space-between; align-items: center; padding: 1.2rem 2rem; }
.nav nav { display: flex; gap: 1.5rem; }
.nav a { color: #b8b8cc; text-decoration: none; }
.nav a:hover { color: #fff; }
.hero { text-align: center; padding: 6rem 1.5rem; background: radial-gradient(600px 300px at 50% 0%, rgb(108 92 231 / .35), transparent); }
.hero h1 { font-size: clamp(2rem, 6vw, 3.5rem); line-height: 1.4; margin: 0 0 1rem; }
.hero h1 span { color: #a29bfe; }
.hero p { color: #b8b8cc; font-size: 1.15rem; max-width: 560px; margin: 0 auto 2rem; line-height: 2; }
.actions { display: flex; gap: 1rem; justify-content: center; flex-wrap: wrap; }
.btn { padding: .9rem 2rem; border-radius: 999px; border: 2px solid #3a3a55; color: #fff; text-decoration: none; font-weight: bold; }
.btn.primary { background: #6c5ce7; border-color: #6c5ce7; }
.btn:hover { transform: translateY(-2px); }`,
      js: `document.querySelectorAll('.btn').forEach(function (btn) {
  btn.addEventListener('click', function (e) {
    e.preventDefault();
    btn.textContent = 'به‌زودی...';
    setTimeout(function () { location.reload(); }, 1200);
  });
});
console.log('کدلند آماده است!');`,
    },
  ],

  jsExamples: [
    { id: 'fibonacci', titleFa: 'دنبالهٔ فیبوناچی', code: `function fibonacci(n) {
  const seq = [0, 1];
  for (let i = 2; i < n; i++) {
    seq.push(seq[i - 1] + seq[i - 2]);
  }
  return seq.slice(0, n);
}

console.log('۱۰ عدد اول فیبوناچی:');
console.log(fibonacci(10).join(', '));` },
    { id: 'array-methods', titleFa: 'متدهای آرایه: map و filter و reduce', code: `const scores = [12, 18, 9, 20, 15, 7, 17];

const passed = scores.filter((s) => s >= 10);
const doubled = passed.map((s) => s * 2);
const total = scores.reduce((sum, s) => sum + s, 0);
const average = total / scores.length;

console.log('نمره‌ها:', scores.join(', '));
console.log('قبول‌شده‌ها:', passed.join(', '));
console.log('دوبرابر قبول‌شده‌ها:', doubled.join(', '));
console.log('میانگین کلاس:', average.toFixed(2));` },
    { id: 'async-await', titleFa: 'Async/Await و Promise', code: `function delay(ms, value) {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

async function main() {
  console.log('شروع...');
  const user = await delay(300, { name: 'سارا', level: 5 });
  console.log('کاربر رسید:', user.name, '- سطح', user.level);

  const [a, b] = await Promise.all([delay(200, 'الف'), delay(100, 'ب')]);
  console.log('نتایج موازی:', a, 'و', b);
  console.log('تمام شد!');
}

main();` },
    { id: 'closures', titleFa: 'کلوژر (Closure)', code: `function makeCounter(start = 0) {
  let count = start; // متغیر خصوصی داخل کلوژر
  return {
    inc() { return ++count; },
    dec() { return --count; },
    value() { return count; },
  };
}

const a = makeCounter(10);
const b = makeCounter();
console.log(a.inc(), a.inc(), a.dec()); // 11 12 11
console.log('شمارندهٔ دوم مستقل است:', b.inc()); // 1
console.log('مقدار نهایی اولی:', a.value());` },
    { id: 'destructuring-spread', titleFa: 'دستراچرینگ و Spread', code: `const user = { name: 'علی', age: 28, city: 'مشهد', job: 'توسعه‌دهنده' };
const { name, city, ...rest } = user;
console.log(name, 'از', city);
console.log('بقیهٔ اطلاعات:', JSON.stringify(rest));

const updated = { ...user, age: 29, city: 'تهران' };
console.log('نسخهٔ به‌روز:', updated.name, updated.age, updated.city);

const nums = [1, 2, 3];
const more = [...nums, 4, 5];
console.log('آرایهٔ گسترش‌یافته:', more.join('-'));

function sum(...args) {
  return args.reduce((a, b) => a + b, 0);
}
console.log('جمع با rest:', sum(1, 2, 3, 4));` },
    { id: 'map-set', titleFa: 'Map و Set', code: `const words = ['پایتون', 'جاوا', 'پایتون', 'گو', 'جاوا', 'پایتون'];
const unique = new Set(words);
console.log('کلمات یکتا:', [...unique].join(', '));
console.log('تعداد یکتا:', unique.size);

const counts = new Map();
for (const w of words) {
  counts.set(w, (counts.get(w) ?? 0) + 1);
}
for (const [word, count] of counts) {
  console.log(word + ': ' + count + ' بار');
}` },
    { id: 'recursion-memo', titleFa: 'بازگشت و مموایزیشن (فاکتوریل و فیبوناچی)', code: `function factorial(n) {
  if (n <= 1) return 1;
  return n * factorial(n - 1);
}
console.log('فاکتوریل ۶ =', factorial(6));

// فیبوناچی بازگشتی با حافظه (مموایزیشن) — بسیار سریع
const memo = new Map([[0, 0], [1, 1]]);
function fib(n) {
  if (memo.has(n)) return memo.get(n);
  const result = fib(n - 1) + fib(n - 2);
  memo.set(n, result);
  return result;
}
console.log('فیبوناچی ۵۰ =', fib(50));
console.log('فیبوناچی ۹۰ =', fib(90));` },
  ],

  httpCodes: [
    { code: 100, name: 'Continue', descFa: 'سرور بخش اول درخواست را گرفته و منتظر ادامه است.', category: '1xx' },
    { code: 101, name: 'Switching Protocols', descFa: 'سرور با تغییر پروتکل موافقت کرده است؛ مثل ارتقا به WebSocket.', category: '1xx' },
    { code: 102, name: 'Processing', descFa: 'درخواست در حال پردازش است و هنوز پاسخی آماده نیست.', category: '1xx' },
    { code: 200, name: 'OK', descFa: 'درخواست با موفقیت انجام شد.', category: '2xx' },
    { code: 201, name: 'Created', descFa: 'منبع جدید با موفقیت ساخته شد.', category: '2xx' },
    { code: 202, name: 'Accepted', descFa: 'درخواست پذیرفته شد ولی پردازش آن هنوز تمام نشده است.', category: '2xx' },
    { code: 204, name: 'No Content', descFa: 'موفق بود ولی محتوایی برای برگرداندن وجود ندارد.', category: '2xx' },
    { code: 206, name: 'Partial Content', descFa: 'فقط بخشی از منبع برگردانده شد؛ برای دانلود تکه‌تکه و استریم.', category: '2xx' },
    { code: 301, name: 'Moved Permanently', descFa: 'آدرس برای همیشه عوض شده است؛ به آدرس جدید برو.', category: '3xx' },
    { code: 302, name: 'Found', descFa: 'ریدایرکت موقت به آدرس دیگر.', category: '3xx' },
    { code: 304, name: 'Not Modified', descFa: 'نسخهٔ کش‌شده هنوز معتبر است و نیازی به دانلود دوباره نیست.', category: '3xx' },
    { code: 307, name: 'Temporary Redirect', descFa: 'ریدایرکت موقت با حفظ متد و بدنهٔ درخواست.', category: '3xx' },
    { code: 308, name: 'Permanent Redirect', descFa: 'ریدایرکت دائمی با حفظ متد و بدنهٔ درخواست.', category: '3xx' },
    { code: 400, name: 'Bad Request', descFa: 'درخواست نامعتبر است؛ سرور نمی‌تواند آن را بفهمد.', category: '4xx' },
    { code: 401, name: 'Unauthorized', descFa: 'احراز هویت لازم است؛ ابتدا وارد شوید.', category: '4xx' },
    { code: 403, name: 'Forbidden', descFa: 'دسترسی ممنوع است؛ حتی با ورود هم اجازه ندارید.', category: '4xx' },
    { code: 404, name: 'Not Found', descFa: 'منبع موردنظر پیدا نشد.', category: '4xx' },
    { code: 405, name: 'Method Not Allowed', descFa: 'این متد HTTP برای این آدرس مجاز نیست.', category: '4xx' },
    { code: 408, name: 'Request Timeout', descFa: 'ارسال درخواست بیش از حد طول کشید و سرور آن را بست.', category: '4xx' },
    { code: 409, name: 'Conflict', descFa: 'درخواست با وضعیت فعلی منبع تداخل دارد؛ مثل ثبت ایمیل تکراری.', category: '4xx' },
    { code: 410, name: 'Gone', descFa: 'منبع برای همیشه حذف شده است.', category: '4xx' },
    { code: 413, name: 'Payload Too Large', descFa: 'بدنهٔ درخواست یا فایل ارسالی بیش از حد بزرگ است.', category: '4xx' },
    { code: 415, name: 'Unsupported Media Type', descFa: 'فرمت دادهٔ ارسالی پشتیبانی نمی‌شود.', category: '4xx' },
    { code: 422, name: 'Unprocessable Entity', descFa: 'داده از نظر فرمتی درست است ولی اعتبارسنجی معنایی رد شد.', category: '4xx' },
    { code: 429, name: 'Too Many Requests', descFa: 'درخواست‌های زیادی فرستاده‌اید؛ محدودیت نرخ (Rate Limit).', category: '4xx' },
    { code: 451, name: 'Unavailable For Legal Reasons', descFa: 'دسترسی به دلایل قانونی مسدود شده است.', category: '4xx' },
    { code: 500, name: 'Internal Server Error', descFa: 'خطای داخلی سرور؛ مشکل از سمت سرور است.', category: '5xx' },
    { code: 501, name: 'Not Implemented', descFa: 'سرور این قابلیت یا متد را پیاده‌سازی نکرده است.', category: '5xx' },
    { code: 502, name: 'Bad Gateway', descFa: 'سرور واسط پاسخ نامعتبر از سرور بالادستی گرفت.', category: '5xx' },
    { code: 503, name: 'Service Unavailable', descFa: 'سرویس موقتاً در دسترس نیست؛ تعمیرات یا بار زیاد.', category: '5xx' },
    { code: 504, name: 'Gateway Timeout', descFa: 'سرور بالادستی در زمان مقرر پاسخ نداد.', category: '5xx' },
    { code: 505, name: 'HTTP Version Not Supported', descFa: 'نسخهٔ HTTP درخواست پشتیبانی نمی‌شود.', category: '5xx' },
    { code: 511, name: 'Network Authentication Required', descFa: 'برای دسترسی به شبکه ابتدا باید احراز هویت کنید؛ مثل وای‌فای هتل.', category: '5xx' },
    { code: 418, name: "I'm a teapot", descFa: 'کد شوخی‌آمیز معروف: «من یک قوری هستم!»', category: '4xx' },
    { code: 426, name: 'Upgrade Required', descFa: 'کلاینت باید پروتکل را ارتقا دهد؛ مثلاً به TLS یا WebSocket.', category: '4xx' },
    { code: 428, name: 'Precondition Required', descFa: 'سرور می‌خواهد درخواست شرطی ارسال شود تا از بازنویسی هم‌زمان جلوگیری شود.', category: '4xx' },
    { code: 431, name: 'Request Header Fields Too Large', descFa: 'هدرهای درخواست بیش از حد بزرگ‌اند؛ اغلب به‌خاطر کوکی زیاد.', category: '4xx' },
    { code: 507, name: 'Insufficient Storage', descFa: 'فضای ذخیره‌سازی سرور برای انجام درخواست کافی نیست.', category: '5xx' },
    { code: 103, name: 'Early Hints', descFa: 'سرور قبل از پاسخ نهایی، منابع مهم را برای پیش‌بارگذاری معرفی می‌کند.', category: '1xx' },
    { code: 207, name: 'Multi-Status', descFa: 'پاسخ شامل وضعیت چند عملیات جداگانه است (WebDAV).', category: '2xx' },
  ],

  mimeTypes: [
    { ext: '.html', mime: 'text/html', descFa: 'صفحهٔ وب HTML' },
    { ext: '.css', mime: 'text/css', descFa: 'فایل استایل CSS' },
    { ext: '.js', mime: 'text/javascript', descFa: 'فایل جاوااسکریپت' },
    { ext: '.json', mime: 'application/json', descFa: 'دادهٔ JSON' },
    { ext: '.png', mime: 'image/png', descFa: 'عکس PNG بدون افت کیفیت' },
    { ext: '.jpg', mime: 'image/jpeg', descFa: 'عکس JPEG فشرده' },
    { ext: '.gif', mime: 'image/gif', descFa: 'عکس یا انیمیشن GIF' },
    { ext: '.svg', mime: 'image/svg+xml', descFa: 'گرافیک برداری SVG' },
    { ext: '.webp', mime: 'image/webp', descFa: 'عکس مدرن WebP با حجم کم' },
    { ext: '.ico', mime: 'image/x-icon', descFa: 'آیکون سایت (favicon)' },
    { ext: '.pdf', mime: 'application/pdf', descFa: 'سند PDF' },
    { ext: '.txt', mime: 'text/plain', descFa: 'متن ساده' },
    { ext: '.md', mime: 'text/markdown', descFa: 'متن مارک‌داون' },
    { ext: '.xml', mime: 'application/xml', descFa: 'دادهٔ XML' },
    { ext: '.csv', mime: 'text/csv', descFa: 'جدول متنی با جداکنندهٔ کاما' },
    { ext: '.zip', mime: 'application/zip', descFa: 'آرشیو فشردهٔ ZIP' },
    { ext: '.tar', mime: 'application/x-tar', descFa: 'آرشیو TAR' },
    { ext: '.gz', mime: 'application/gzip', descFa: 'فایل فشردهٔ Gzip' },
    { ext: '.mp3', mime: 'audio/mpeg', descFa: 'صدای MP3' },
    { ext: '.wav', mime: 'audio/wav', descFa: 'صدای WAV بدون فشرده‌سازی' },
    { ext: '.ogg', mime: 'audio/ogg', descFa: 'صدای Ogg' },
    { ext: '.mp4', mime: 'video/mp4', descFa: 'ویدئوی MP4' },
    { ext: '.webm', mime: 'video/webm', descFa: 'ویدئوی WebM مخصوص وب' },
    { ext: '.mov', mime: 'video/quicktime', descFa: 'ویدئوی QuickTime' },
    { ext: '.woff', mime: 'font/woff', descFa: 'فونت وب WOFF' },
    { ext: '.woff2', mime: 'font/woff2', descFa: 'فونت وب WOFF2 با فشرده‌سازی بهتر' },
    { ext: '.ttf', mime: 'font/ttf', descFa: 'فونت TrueType' },
    { ext: '.otf', mime: 'font/otf', descFa: 'فونت OpenType' },
    { ext: '.doc', mime: 'application/msword', descFa: 'سند قدیمی Word' },
    { ext: '.docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', descFa: 'سند Word مدرن' },
    { ext: '.xls', mime: 'application/vnd.ms-excel', descFa: 'صفحهٔ گستردهٔ قدیمی Excel' },
    { ext: '.xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', descFa: 'صفحهٔ گستردهٔ Excel مدرن' },
    { ext: '.pptx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', descFa: 'ارائهٔ PowerPoint' },
    { ext: '.wasm', mime: 'application/wasm', descFa: 'ماژول WebAssembly' },
    { ext: '.bin', mime: 'application/octet-stream', descFa: 'دادهٔ باینری عمومی' },
  ],

  gitignoreTemplates: {
    node: `# وابستگی‌ها
node_modules/
npm-debug.log*
yarn-debug.log*
yarn-error.log*
pnpm-debug.log*

# خروجی بیلد
dist/
build/
.next/
out/
coverage/

# متغیرهای محیطی
.env
.env.local
.env.*.local

# لاگ و کش
logs/
*.log
.cache/
.turbo/

# سیستم‌عامل و ویرایشگر
.DS_Store
.idea/
.vscode/
*.swp`,
    python: `# بایت‌کد پایتون
__pycache__/
*.py[cod]
*$py.class

# محیط مجازی
.venv/
venv/
env/
ENV/

# توزیع و پکیج
dist/
build/
*.egg-info/
.eggs/

# تست و پوشش
.pytest_cache/
.coverage
htmlcov/
.mypy_cache/

# متغیرهای محیطی و دفترچه
.env
.ipynb_checkpoints/

# ویرایشگر
.idea/
.vscode/`,
    java: `# خروجی کامپایل
*.class
target/
build/
out/

# Maven / Gradle
.gradle/
.mvn/wrapper/maven-wrapper.jar
!**/src/main/**/target/
!**/src/test/**/target/

# لاگ
*.log

# ویرایشگر
.idea/
*.iml
.vscode/
.settings/
.classpath
.project

# سیستم‌عامل
.DS_Store`,
    go: `# باینری‌ها
*.exe
*.exe~
*.dll
*.so
*.dylib
/bin/
/dist/

# تست
*.test
*.out
coverage.txt

# فضای کاری گو
go.work
go.work.sum

# متغیرهای محیطی
.env

# ویرایشگر
.idea/
.vscode/`,
    rust: `# خروجی Cargo
/target/
**/*.rs.bk

# فایل قفل کتابخانه‌ها (برای اپلیکیشن نگه دارید)
# Cargo.lock

# متغیرهای محیطی
.env

# ویرایشگر
.idea/
.vscode/
*.swp

# سیستم‌عامل
.DS_Store`,
    react: `# وابستگی‌ها
node_modules/

# خروجی بیلد
/build
/dist
/.next
/out

# متغیرهای محیطی
.env
.env.local
.env.development.local
.env.test.local
.env.production.local

# لاگ
npm-debug.log*
yarn-debug.log*
yarn-error.log*

# متفرقه
.DS_Store
coverage/
*.local`,
    vue: `# وابستگی‌ها
node_modules/

# خروجی بیلد
dist/
.nuxt/
.output/
.cache/

# متغیرهای محیطی
.env
.env.local
.env.*.local

# لاگ
npm-debug.log*
yarn-debug.log*
pnpm-debug.log*

# ویرایشگر
.idea/
.vscode/
*.swp

# سیستم‌عامل
.DS_Store`,
    android: `# فایل‌های ساخته‌شده
*.apk
*.aab
*.dex
*.class
bin/
gen/
out/
build/

# Gradle
.gradle/
local.properties
gradle-app.setting

# Android Studio
.idea/
*.iml
.cxx/
captures/
.externalNativeBuild/

# کلید امضا (محرمانه!)
*.jks
*.keystore

# سیستم‌عامل
.DS_Store`,
    macos: `# فایل‌های سیستمی مک
.DS_Store
.AppleDouble
.LSOverride

# متادیتای دیسک
._*
.Spotlight-V100
.Trashes
.fseventsd
.TemporaryItems

# ایکس‌کد
xcuserdata/
*.xcscmblueprint
*.xccheckout
DerivedData/`,
    windows: `# فایل‌های سیستمی ویندوز
Thumbs.db
Thumbs.db:encryptable
ehthumbs.db
ehthumbs_vista.db
Desktop.ini
$RECYCLE.BIN/

# فایل‌های موقت
*.tmp
*.temp
*.log
*.bak
*.swp

# Visual Studio
.vs/
*.user
*.suo
[Bb]in/
[Oo]bj/`,
    vscode: `# تنظیمات شخصی VS Code
.vscode/*
!.vscode/settings.json
!.vscode/tasks.json
!.vscode/launch.json
!.vscode/extensions.json
!.vscode/*.code-snippets

# تاریخچهٔ محلی
.history/
*.vsix

# افزونه‌های محلی
.vscode-test/`,
  },

  typingSnippets: [
    { id: 'type-js-fn', titleFa: 'تابع جاوااسکریپت', lang: 'javascript', code: `function sumArray(numbers) {
  let total = 0;
  for (const n of numbers) {
    total += n;
  }
  return total;
}
console.log(sumArray([1, 2, 3, 4]));` },
    { id: 'type-py-class', titleFa: 'کلاس پایتون', lang: 'python', code: `class Animal:
    def __init__(self, name):
        self.name = name

    def speak(self):
        return f"{self.name} صدا می‌دهد"

cat = Animal("پیشی")
print(cat.speak())` },
    { id: 'type-css-card', titleFa: 'کارت CSS', lang: 'css', code: `.card {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1.5rem;
  border-radius: 16px;
  background: #ffffff;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.1);
}` },
    { id: 'type-js-async', titleFa: 'Async/Await', lang: 'javascript', code: `async function loadUsers() {
  try {
    const res = await fetch('/api/users');
    const users = await res.json();
    return users;
  } catch (error) {
    console.error('خطا:', error);
    return [];
  }
}` },
    { id: 'type-sql-query', titleFa: 'کوئری SQL', lang: 'sql', code: `SELECT u.name, COUNT(o.id) AS orders
FROM users u
LEFT JOIN orders o ON o.user_id = u.id
WHERE u.active = true
GROUP BY u.id, u.name
ORDER BY orders DESC
LIMIT 10;` },
    { id: 'type-html-form', titleFa: 'فرم HTML', lang: 'html', code: `<form method="post" action="/login">
  <label for="email">ایمیل</label>
  <input id="email" type="email" required>
  <label for="pass">رمز عبور</label>
  <input id="pass" type="password" required>
  <button type="submit">ورود</button>
</form>` },
    { id: 'type-py-loop', titleFa: 'حلقهٔ پایتون', lang: 'python', code: `students = ["سارا", "علی", "مریم"]
for index, name in enumerate(students, 1):
    print(index, name)

squares = [n * n for n in range(1, 6)]
print(squares)` },
  ],

  regexCheats: [
    { pattern: '^[\\w.+-]+@[\\w-]+\\.[\\w.]{2,}$', descFa: 'ایمیل ساده و کاربردی', example: 'sara.dev+test@example.com' },
    { pattern: '^09\\d{9}$', descFa: 'شماره موبایل ایران (۱۱ رقمی با ۰۹)', example: '09123456789' },
    { pattern: '^\\+98\\d{10}$', descFa: 'شماره موبایل ایران با کد کشور', example: '+989123456789' },
    { pattern: '^https?://[^\\s/$.?#].[^\\s]*$', descFa: 'آدرس اینترنتی (URL)', example: 'https://example.com/page?q=1' },
    { pattern: '^[\\u0600-\\u06FF\\s]+$', descFa: 'فقط متن فارسی و فاصله', example: 'سلام دنیا' },
    { pattern: '^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^\\w\\s]).{8,}$', descFa: 'رمز عبور قوی: حروف کوچک و بزرگ، عدد و نشانه، حداقل ۸ کاراکتر', example: 'Passw0rd!' },
    { pattern: '^\\d{4}-\\d{2}-\\d{2}$', descFa: 'تاریخ میلادی به فرمت ISO', example: '2026-12-24' },
    { pattern: '^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$', descFa: 'کد رنگ هگز CSS', example: '#6c5ce7' },
    { pattern: '^(?:\\d{1,3}\\.){3}\\d{1,3}$', descFa: 'آدرس IPv4 (فرم کلی)', example: '192.168.1.1' },
    { pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$', descFa: 'اسلاگ URL با خط تیره', example: 'learn-javascript-fast' },
    { pattern: '^\\d+$', descFa: 'فقط عدد صحیح مثبت', example: '12345' },
    { pattern: '^-?\\d+(\\.\\d+)?$', descFa: 'عدد صحیح یا اعشاری (با علامت اختیاری)', example: '-3.14' },
    { pattern: '^[a-zA-Z][\\w-]{2,15}$', descFa: 'نام کاربری: شروع با حرف، ۳ تا ۱۶ کاراکتر', example: 'sara_dev-99' },
    { pattern: '^\\d{10}$', descFa: 'کد ملی ایران (۱۰ رقمی؛ اعتبارسنجی کامل نیازمند چک‌سام است)', example: '0012345678' },
    { pattern: '^\\d{5}-?\\d{5}$', descFa: 'کد پستی ایران (۱۰ رقمی)', example: '12345-67890' },
    { pattern: '<[^>]+>', descFa: 'پیدا کردن تگ‌های HTML', example: '<div class="box">' },
    { pattern: '\\b\\w+\\b', descFa: 'استخراج تک‌تک کلمات متن انگلیسی', example: 'hello world' },
    { pattern: '^\\s+|\\s+$', descFa: 'فاصله‌های ابتدا و انتهای رشته (برای trim)', example: '  متن  ' },
    { pattern: '(\\d)(?=(\\d{3})+(?!\\d))', descFa: 'جداکنندهٔ هزارگان برای اعداد (جایگزینی با $1,)', example: '1234567' },
    { pattern: '^([01]\\d|2[0-3]):[0-5]\\d$', descFa: 'ساعت ۲۴ ساعته (HH:MM)', example: '23:59' },
    { pattern: '\\.(jpg|jpeg|png|gif|webp)$', descFa: 'پسوند فایل عکس', example: 'photo.webp' },
    { pattern: '^[\\u0600-\\u06FFa-zA-Z0-9\\s]+$', descFa: 'متن فارسی/انگلیسی بدون نشانهٔ خاص', example: 'درس ۳ جاوااسکریپت' },
  ],

  cronPresets: [
    { expr: '* * * * *', descFa: 'هر دقیقه' },
    { expr: '*/5 * * * *', descFa: 'هر ۵ دقیقه' },
    { expr: '*/15 * * * *', descFa: 'هر ۱۵ دقیقه' },
    { expr: '0 * * * *', descFa: 'هر ساعت، سر ساعت' },
    { expr: '0 0 * * *', descFa: 'هر روز ساعت ۱۲ شب (نیمه‌شب)' },
    { expr: '0 9 * * *', descFa: 'هر روز ساعت ۹ صبح' },
    { expr: '30 8 * * 1-5', descFa: 'روزهای کاری هفته ساعت ۸:۳۰ صبح' },
    { expr: '0 0 * * 0', descFa: 'هر یکشنبه نیمه‌شب (هفتگی)' },
    { expr: '0 0 1 * *', descFa: 'اول هر ماه میلادی، نیمه‌شب (ماهانه)' },
    { expr: '0 2 * * *', descFa: 'هر روز ساعت ۲ بامداد؛ مناسب بکاپ شبانه' },
    { expr: '0 0 1 1 *', descFa: 'اول ژانویه هر سال (سالانه)' },
  ],
};

if (typeof window !== 'undefined') window.CLData = CLData;
export default CLData;
export { CLData };

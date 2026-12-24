// CodeLand — data2.js : گسترش محتوایی (موج دوم)
// اسنیپت‌های TypeScript/Go/Rust/PHP/Java/JS/Python، چیت‌شیت‌های جدید،
// قالب‌های پلی‌گراند و متن‌های تایپ. اگر window.CLData از قبل وجود داشته باشد
// (یعنی data.js قبل از این فایل لود شده)، محتوا داخل همان آبجکت ادغام می‌شود؛
// در غیر این صورت فقط export می‌شود و در Node هم بدون خطا لود می‌شود.

const additions = {
  snippets: [
    // ---------- TypeScript (8) ----------
    { id: 'ts-generic-first', title: 'تابع جنریک (Generic)', lang: 'typescript', tags: ['generics', 'types'], desc: 'تابعی که با هر نوعی کار می‌کند و نوع خروجی را از ورودی حدس می‌زند.', code: `function first<T>(items: T[]): T | undefined {
  return items[0];
}

const n = first([10, 20, 30]);        // number | undefined
const s = first(['سارا', 'علی']);      // string | undefined
console.log(n, s);

// محدودکردن نوع با extends:
function longest<T extends { length: number }>(a: T, b: T): T {
  return a.length >= b.length ? a : b;
}
console.log(longest('سلام', 'خداحافظ'));` },
    { id: 'ts-discriminated-union', title: 'یونیون متمایز (Discriminated Union)', lang: 'typescript', tags: ['union', 'types', 'result'], desc: 'مدل‌کردن حالت‌های موفق/ناموفق طوری که کامپایلر خودش نوع را باریک کند.', code: `type Result<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

function parseAge(input: string): Result<number> {
  const age = Number(input);
  if (!Number.isInteger(age) || age < 0) {
    return { ok: false, error: 'سن معتبر نیست' };
  }
  return { ok: true, value: age };
}

const r = parseAge('28');
if (r.ok) {
  console.log('سن:', r.value); // اینجا value حتماً number است
} else {
  console.error(r.error);
}` },
    { id: 'ts-utility-types', title: 'تایپ‌های کمکی (Utility Types)', lang: 'typescript', tags: ['utility-types', 'types'], desc: 'Partial و Pick و Omit و Record برای ساختن تایپ‌های جدید از تایپ موجود.', code: `interface User {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
}

type UserPatch = Partial<User>;              // همهٔ فیلدها اختیاری (برای آپدیت)
type PublicUser = Omit<User, 'passwordHash'>; // بدون فیلد حساس
type UserPreview = Pick<User, 'id' | 'name'>; // فقط دو فیلد
type RoleMap = Record<'admin' | 'editor' | 'viewer', string[]>;

const patch: UserPatch = { name: 'مریم' };
const preview: UserPreview = { id: 1, name: 'مریم' };
const roles: RoleMap = { admin: ['*'], editor: ['write'], viewer: ['read'] };
console.log(patch, preview, roles.viewer);` },
    { id: 'ts-type-guard', title: 'گارد تایپ (Type Guard)', lang: 'typescript', tags: ['type-guard', 'validation'], desc: 'بررسی زمان اجرا که به کامپایلر ثابت می‌کند مقدار واقعاً از نوع موردنظر است.', code: `interface User { id: number; name: string; }

function isUser(value: unknown): value is User {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    'name' in value &&
    typeof (value as User).id === 'number' &&
    typeof (value as User).name === 'string'
  );
}

const data: unknown = JSON.parse('{"id":1,"name":"سارا"}');
if (isUser(data)) {
  console.log(data.name.toUpperCase()); // اینجا data از نوع User است
}` },
    { id: 'ts-typed-fetch', title: 'Fetch تایپ‌دار', lang: 'typescript', tags: ['fetch', 'async', 'api', 'generics'], desc: 'گرفتن JSON از API با نوع مشخص خروجی و مدیریت خطای HTTP.', code: `interface Post { id: number; title: string; body: string; }

async function getJSON<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return (await res.json()) as T;
}

async function main(): Promise<void> {
  const posts = await getJSON<Post[]>('https://jsonplaceholder.typicode.com/posts');
  console.log(posts.length, posts[0].title);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
});` },
    { id: 'ts-class-private', title: 'کلاس با فیلد خصوصی', lang: 'typescript', tags: ['class', 'oop'], desc: 'کپسوله‌سازی با #private واقعی و readonly؛ موجودی فقط از راه متدها تغییر می‌کند.', code: `class BankAccount {
  readonly owner: string;
  #balance: number;

  constructor(owner: string, initial = 0) {
    this.owner = owner;
    this.#balance = initial;
  }

  deposit(amount: number): void {
    if (amount <= 0) throw new Error('مبلغ باید مثبت باشد');
    this.#balance += amount;
  }

  withdraw(amount: number): boolean {
    if (amount > this.#balance) return false;
    this.#balance -= amount;
    return true;
  }

  get balance(): number {
    return this.#balance;
  }
}

const acc = new BankAccount('علی', 1000);
acc.deposit(500);
console.log(acc.owner, acc.balance); // علی 1500` },
    { id: 'ts-keyof-record', title: 'keyof و Record برای کانفیگ', lang: 'typescript', tags: ['keyof', 'record', 'config'], desc: 'خواندن امن از آبجکت کانفیگ؛ کلید اشتباه در زمان کامپایل گرفته می‌شود.', code: `const config = {
  apiUrl: 'https://api.example.com',
  timeout: 8000,
  retries: 3,
} as const;

type ConfigKey = keyof typeof config; // 'apiUrl' | 'timeout' | 'retries'

function getConfig<K extends ConfigKey>(key: K): (typeof config)[K] {
  return config[key];
}

const url: string = getConfig('apiUrl');
const timeout: number = getConfig('timeout');
// getConfig('nope'); // خطای کامپایل!
console.log(url, timeout);` },
    { id: 'ts-debounce-generic', title: 'دیبونس تایپ‌دار', lang: 'typescript', tags: ['generics', 'events', 'utility'], desc: 'نسخهٔ TypeScript دیبونس که امضای تابع اصلی را کامل حفظ می‌کند.', code: `function debounce<A extends unknown[]>(
  fn: (...args: A) => void,
  delay = 300,
): (...args: A) => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (...args: A) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

const onSearch = debounce((query: string, page: number) => {
  console.log('search', query, 'page', page);
}, 400);

onSearch('تایپ‌اسکریپت', 1);
// onSearch(123, 1); // خطای کامپایل: آرگومان اول باید string باشد` },

    // ---------- Go (7) ----------
    { id: 'go-http-json', title: 'سرور HTTP با پاسخ JSON', lang: 'go', tags: ['http', 'api', 'server'], desc: 'سرور سادهٔ Go با هندلر JSON و روتینگ داخلی نسخه‌های جدید (Go 1.22+).', code: `package main

import (
	"encoding/json"
	"log"
	"net/http"
)

type User struct {
	ID   int    \`json:"id"\`
	Name string \`json:"name"\`
}

func main() {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /users/{id}", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(User{ID: 1, Name: "Sara"})
	})
	log.Println("listening on :8080")
	log.Fatal(http.ListenAndServe(":8080", mux))
}` },
    { id: 'go-goroutine-waitgroup', title: 'گوروتین و WaitGroup', lang: 'go', tags: ['concurrency', 'goroutine'], desc: 'اجرای موازی چند کار و صبرکردن تا تمام‌شدن همهٔ آن‌ها.', code: `package main

import (
	"fmt"
	"sync"
	"time"
)

func main() {
	var wg sync.WaitGroup
	for i := 1; i <= 3; i++ {
		wg.Add(1)
		go func(id int) {
			defer wg.Done()
			time.Sleep(time.Duration(id) * 100 * time.Millisecond)
			fmt.Println("worker", id, "done")
		}(i)
	}
	wg.Wait()
	fmt.Println("all workers finished")
}` },
    { id: 'go-channel-pipeline', title: 'پایپ‌لاین با کانال', lang: 'go', tags: ['concurrency', 'channel', 'pipeline'], desc: 'تولیدکننده و مصرف‌کننده با کانال؛ بستن کانال یعنی پایان داده.', code: `package main

import "fmt"

func generate(nums ...int) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for _, n := range nums {
			out <- n
		}
	}()
	return out
}

func square(in <-chan int) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for n := range in {
			out <- n * n
		}
	}()
	return out
}

func main() {
	for v := range square(generate(1, 2, 3, 4)) {
		fmt.Println(v) // 1 4 9 16
	}
}` },
    { id: 'go-error-wrapping', title: 'پیچیدن خطا با %w', lang: 'go', tags: ['error-handling'], desc: 'افزودن زمینه به خطا بدون ازدست‌دادن خطای اصلی؛ با errors.Is قابل بررسی است.', code: `package main

import (
	"errors"
	"fmt"
	"os"
)

func loadConfig(path string) ([]byte, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, fmt.Errorf("load config %q: %w", path, err)
	}
	return data, nil
}

func main() {
	_, err := loadConfig("config.json")
	if errors.Is(err, os.ErrNotExist) {
		fmt.Println("فایل کانفیگ وجود ندارد؛ از پیش‌فرض استفاده می‌کنیم")
		return
	}
	if err != nil {
		fmt.Println("خطا:", err)
	}
}` },
    { id: 'go-json-file', title: 'خواندن و نوشتن JSON فایل', lang: 'go', tags: ['json', 'file'], desc: 'تبدیل struct به JSON و برعکس با تگ‌های json.', code: `package main

import (
	"encoding/json"
	"fmt"
	"os"
)

type Settings struct {
	Theme string \`json:"theme"\`
	Lang  string \`json:"lang"\`
}

func main() {
	s := Settings{Theme: "dark", Lang: "fa"}
	data, err := json.MarshalIndent(s, "", "  ")
	if err != nil {
		panic(err)
	}
	if err := os.WriteFile("settings.json", data, 0o644); err != nil {
		panic(err)
	}

	raw, _ := os.ReadFile("settings.json")
	var loaded Settings
	if err := json.Unmarshal(raw, &loaded); err != nil {
		panic(err)
	}
	fmt.Println(loaded.Theme, loaded.Lang)
}` },
    { id: 'go-context-timeout', title: 'تایم‌اوت با context', lang: 'go', tags: ['context', 'timeout', 'concurrency'], desc: 'لغو خودکار عملیات طولانی با context.WithTimeout.', code: `package main

import (
	"context"
	"fmt"
	"time"
)

func slowWork(ctx context.Context) error {
	select {
	case <-time.After(2 * time.Second):
		fmt.Println("کار تمام شد")
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

func main() {
	ctx, cancel := context.WithTimeout(context.Background(), 500*time.Millisecond)
	defer cancel()

	if err := slowWork(ctx); err != nil {
		fmt.Println("لغو شد:", err) // context deadline exceeded
	}
}` },
    { id: 'go-sort-structs', title: 'مرتب‌سازی اسلایس struct', lang: 'go', tags: ['sort', 'slice'], desc: 'مرتب‌سازی با slices.SortFunc (Go 1.21+) بر اساس چند کلید.', code: `package main

import (
	"cmp"
	"fmt"
	"slices"
)

type Student struct {
	Name  string
	Score int
}

func main() {
	students := []Student{
		{"Sara", 18}, {"Ali", 20}, {"Maryam", 18}, {"Reza", 15},
	}
	// اول نمرهٔ بیشتر، بعد نام الفبایی
	slices.SortFunc(students, func(a, b Student) int {
		if c := cmp.Compare(b.Score, a.Score); c != 0 {
			return c
		}
		return cmp.Compare(a.Name, b.Name)
	})
	for _, s := range students {
		fmt.Println(s.Name, s.Score)
	}
}` },

    // ---------- Rust (6) ----------
    { id: 'rust-ownership-borrow', title: 'مالکیت و قرض‌گرفتن (Borrowing)', lang: 'rust', tags: ['ownership', 'borrow'], desc: 'ارسال ارجاع به‌جای انتقال مالکیت تا مقدار بعد از تابع هم قابل استفاده بماند.', code: `fn word_count(text: &str) -> usize {
    text.split_whitespace().count()
}

fn main() {
    let sentence = String::from("rust is fast and safe");
    let count = word_count(&sentence); // فقط قرض داده شد
    println!("{sentence} -> {count} words"); // هنوز مالک sentence هستیم

    let mut nums = vec![3, 1, 2];
    nums.sort();
    println!("{:?}", nums);
}` },
    { id: 'rust-result-question', title: 'مدیریت خطا با Result و ?', lang: 'rust', tags: ['result', 'error-handling'], desc: 'عملگر ? خطا را به‌صورت خودکار به صداکننده برمی‌گرداند.', code: `use std::fs;
use std::num::ParseIntError;

fn read_number(path: &str) -> Result<i64, Box<dyn std::error::Error>> {
    let text = fs::read_to_string(path)?;
    let number: i64 = text.trim().parse()?;
    Ok(number)
}

fn parse_age(s: &str) -> Result<u8, ParseIntError> {
    s.parse::<u8>()
}

fn main() {
    match parse_age("28") {
        Ok(age) => println!("age = {age}"),
        Err(e) => println!("invalid age: {e}"),
    }
    println!("{:?}", read_number("number.txt"));
}` },
    { id: 'rust-struct-trait', title: 'Struct و Trait', lang: 'rust', tags: ['struct', 'trait', 'oop'], desc: 'تعریف رفتار مشترک با trait و پیاده‌سازی آن برای یک struct.', code: `trait Describable {
    fn describe(&self) -> String;
}

struct Course {
    title: String,
    lessons: u32,
}

impl Course {
    fn new(title: &str, lessons: u32) -> Self {
        Self { title: title.to_string(), lessons }
    }
}

impl Describable for Course {
    fn describe(&self) -> String {
        format!("{} ({} lessons)", self.title, self.lessons)
    }
}

fn main() {
    let c = Course::new("Rust Basics", 24);
    println!("{}", c.describe());
}` },
    { id: 'rust-iterators', title: 'ایترتورها: map و filter و collect', lang: 'rust', tags: ['iterator', 'functional'], desc: 'پردازش زنجیره‌ای کالکشن‌ها بدون حلقهٔ دستی.', code: `fn main() {
    let scores = vec![12, 18, 9, 20, 15, 7, 17];

    let passed: Vec<i32> = scores
        .iter()
        .filter(|&&s| s >= 10)
        .map(|&s| s * 2)
        .collect();
    println!("{:?}", passed); // [24, 36, 40, 30, 34]

    let total: i32 = scores.iter().sum();
    let max = scores.iter().max().copied().unwrap_or(0);
    println!("total={total} max={max}");
}` },
    { id: 'rust-hashmap-count', title: 'شمارش کلمات با HashMap', lang: 'rust', tags: ['hashmap', 'entry'], desc: 'API ورودی (entry) برای شمارش بدون بررسی دستی وجود کلید.', code: `use std::collections::HashMap;

fn main() {
    let text = "rust is fast rust is safe";
    let mut counts: HashMap<&str, u32> = HashMap::new();

    for word in text.split_whitespace() {
        *counts.entry(word).or_insert(0) += 1;
    }

    for (word, count) in &counts {
        println!("{word}: {count}");
    }
    println!("rust = {}", counts.get("rust").copied().unwrap_or(0));
}` },
    { id: 'rust-enum-match', title: 'Enum و Match', lang: 'rust', tags: ['enum', 'match', 'option'], desc: 'مدل‌کردن حالت‌ها با enum و مدیریت همهٔ شاخه‌ها با match.', code: `enum Shape {
    Circle(f64),
    Rectangle { width: f64, height: f64 },
}

impl Shape {
    fn area(&self) -> f64 {
        match self {
            Shape::Circle(r) => std::f64::consts::PI * r * r,
            Shape::Rectangle { width, height } => width * height,
        }
    }
}

fn main() {
    let shapes = vec![
        Shape::Circle(2.0),
        Shape::Rectangle { width: 3.0, height: 4.0 },
    ];
    for shape in &shapes {
        println!("area = {:.2}", shape.area());
    }

    let maybe: Option<i32> = Some(42);
    println!("{}", maybe.map(|n| n + 1).unwrap_or(0));
}` },

    // ---------- PHP (6) ----------
    { id: 'php-pdo-prepared', title: 'PDO با Prepared Statement', lang: 'php', tags: ['pdo', 'database', 'security'], desc: 'کوئری امن دیتابیس بدون خطر SQL Injection.', code: `<?php
$pdo = new PDO(
    'mysql:host=localhost;dbname=app;charset=utf8mb4',
    'db_user',
    'db_password',
    [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
);

$stmt = $pdo->prepare('SELECT id, name FROM users WHERE city = :city');
$stmt->execute(['city' => 'تهران']);
$users = $stmt->fetchAll(PDO::FETCH_ASSOC);

foreach ($users as $user) {
    echo $user['id'] . ': ' . $user['name'] . PHP_EOL;
}` },
    { id: 'php-password-hash', title: 'هش‌کردن امن رمز عبور', lang: 'php', tags: ['security', 'auth', 'password'], desc: 'password_hash و password_verify؛ هرگز رمز را خام ذخیره نکنید.', code: `<?php
// هنگام ثبت‌نام: هش را در دیتابیس ذخیره کنید
$hash = password_hash($_POST['password'], PASSWORD_DEFAULT);

// هنگام ورود:
$stmt = $pdo->prepare('SELECT id, password_hash FROM users WHERE email = ?');
$stmt->execute([$_POST['email']]);
$user = $stmt->fetch(PDO::FETCH_ASSOC);

if ($user && password_verify($_POST['password'], $user['password_hash'])) {
    session_start();
    $_SESSION['user_id'] = $user['id'];
    echo 'خوش آمدید';
} else {
    http_response_code(401);
    echo 'ایمیل یا رمز عبور اشتباه است';
}` },
    { id: 'php-array-functions', title: 'پردازش آرایه با map و filter', lang: 'php', tags: ['array', 'functional'], desc: 'تبدیل و فیلتر آرایه با توابع داخلی و arrow function.', code: `<?php
$products = [
    ['name' => 'لپ‌تاپ', 'price' => 45000000],
    ['name' => 'ماوس', 'price' => 800000],
    ['name' => 'کیبورد', 'price' => 2500000],
];

$expensive = array_filter($products, fn($p) => $p['price'] > 1000000);
$names = array_map(fn($p) => $p['name'], $expensive);
$total = array_reduce($products, fn($sum, $p) => $sum + $p['price'], 0);

print_r(array_values($names));
echo 'مجموع: ' . number_format($total) . ' تومان' . PHP_EOL;` },
    { id: 'php-class-interface', title: 'کلاس و اینترفیس', lang: 'php', tags: ['oop', 'class', 'interface'], desc: 'قرارداد مشترک با interface و سازندهٔ promoted properties در PHP 8.', code: `<?php
interface Notifier {
    public function send(string $to, string $message): bool;
}

class EmailNotifier implements Notifier {
    public function __construct(private string $from) {}

    public function send(string $to, string $message): bool {
        $headers = 'From: ' . $this->from;
        return mail($to, 'اعلان', $message, $headers);
    }
}

class SmsNotifier implements Notifier {
    public function send(string $to, string $message): bool {
        // اتصال به API پنل پیامک
        echo "SMS to $to: $message" . PHP_EOL;
        return true;
    }
}

$notifier = new SmsNotifier();
$notifier->send('09120000000', 'کد تایید شما: 1234');` },
    { id: 'php-json-api', title: 'پاسخ JSON برای API', lang: 'php', tags: ['api', 'json', 'http'], desc: 'خروجی استاندارد API با کد وضعیت و هدر درست.', code: `<?php
header('Content-Type: application/json; charset=utf-8');

function respond(array $data, int $status = 200): void {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

$id = filter_input(INPUT_GET, 'id', FILTER_VALIDATE_INT);
if ($id === false || $id === null) {
    respond(['error' => 'شناسه معتبر نیست'], 400);
}

respond(['id' => $id, 'name' => 'سارا', 'active' => true]);` },
    { id: 'php-validation', title: 'اعتبارسنجی ورودی فرم', lang: 'php', tags: ['validation', 'form', 'security'], desc: 'بررسی ایمیل و فیلدهای الزامی و نمایش خطاها به کاربر.', code: `<?php
$errors = [];
$name = trim($_POST['name'] ?? '');
$email = trim($_POST['email'] ?? '');

if ($name === '') {
    $errors[] = 'نام الزامی است';
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    $errors[] = 'ایمیل معتبر نیست';
}

if ($errors) {
    foreach ($errors as $error) {
        echo '<p>' . htmlspecialchars($error, ENT_QUOTES, 'UTF-8') . '</p>';
    }
} else {
    echo 'سلام ' . htmlspecialchars($name, ENT_QUOTES, 'UTF-8');
}` },

    // ---------- Java (6) ----------
    { id: 'java-record-stream', title: 'Record و Stream', lang: 'java', tags: ['record', 'stream', 'functional'], desc: 'کلاس دادهٔ کوتاه با record و فیلتر/مرتب‌سازی با Stream (Java 16+).', code: `import java.util.Comparator;
import java.util.List;

public class Main {
    record Student(String name, int score) {}

    public static void main(String[] args) {
        List<Student> students = List.of(
            new Student("Sara", 18),
            new Student("Ali", 9),
            new Student("Maryam", 20)
        );

        List<String> passed = students.stream()
            .filter(s -> s.score() >= 10)
            .sorted(Comparator.comparingInt(Student::score).reversed())
            .map(Student::name)
            .toList();

        System.out.println(passed); // [Maryam, Sara]
    }
}` },
    { id: 'java-hashmap-merge', title: 'شمارش با HashMap.merge', lang: 'java', tags: ['hashmap', 'collections'], desc: 'شمارش تکرار کلمات در یک خط با متد merge.', code: `import java.util.HashMap;
import java.util.Map;

public class Main {
    public static void main(String[] args) {
        String text = "java is fast java is fun";
        Map<String, Integer> counts = new HashMap<>();

        for (String word : text.split(" ")) {
            counts.merge(word, 1, Integer::sum);
        }

        counts.forEach((word, count) ->
            System.out.println(word + ": " + count));
        System.out.println("java = " + counts.getOrDefault("java", 0));
    }
}` },
    { id: 'java-try-resources', title: 'خواندن فایل با try-with-resources', lang: 'java', tags: ['file', 'io', 'exception'], desc: 'بستن خودکار فایل حتی هنگام خطا؛ خواندن خط‌به‌خط با BufferedReader.', code: `import java.io.BufferedReader;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

public class Main {
    public static void main(String[] args) {
        Path path = Path.of("notes.txt");
        try (BufferedReader reader = Files.newBufferedReader(path, StandardCharsets.UTF_8)) {
            String line;
            int number = 1;
            while ((line = reader.readLine()) != null) {
                System.out.println(number++ + ": " + line);
            }
        } catch (IOException e) {
            System.err.println("خطا در خواندن فایل: " + e.getMessage());
        }
    }
}` },
    { id: 'java-completable-future', title: 'کار موازی با CompletableFuture', lang: 'java', tags: ['async', 'concurrency', 'future'], desc: 'اجرای دو کار هم‌زمان و ترکیب نتیجهٔ آن‌ها.', code: `import java.util.concurrent.CompletableFuture;

public class Main {
    static String fetchUser() {
        sleep(300);
        return "Sara";
    }

    static int fetchScore() {
        sleep(200);
        return 95;
    }

    static void sleep(long ms) {
        try { Thread.sleep(ms); } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    public static void main(String[] args) {
        CompletableFuture<String> user = CompletableFuture.supplyAsync(Main::fetchUser);
        CompletableFuture<Integer> score = CompletableFuture.supplyAsync(Main::fetchScore);

        String result = user.thenCombine(score,
            (name, s) -> name + " scored " + s).join();
        System.out.println(result);
    }
}` },
    { id: 'java-enum-field', title: 'Enum با فیلد و متد', lang: 'java', tags: ['enum', 'oop'], desc: 'enum جاوا یک کلاس کامل است؛ می‌تواند داده و رفتار داشته باشد.', code: `public class Main {
    enum Status {
        PENDING("در انتظار"),
        PAID("پرداخت‌شده"),
        SHIPPED("ارسال‌شده"),
        CANCELLED("لغوشده");

        private final String labelFa;

        Status(String labelFa) {
            this.labelFa = labelFa;
        }

        String labelFa() {
            return labelFa;
        }

        boolean isFinal() {
            return this == SHIPPED || this == CANCELLED;
        }
    }

    public static void main(String[] args) {
        Status status = Status.valueOf("PAID");
        System.out.println(status.labelFa() + " - final? " + status.isFinal());
    }
}` },
    { id: 'java-optional', title: 'Optional به‌جای null', lang: 'java', tags: ['optional', 'null-safety'], desc: 'نمایش صریح «ممکن است نباشد» و زنجیرهٔ map و orElse.', code: `import java.util.Map;
import java.util.Optional;

public class Main {
    static final Map<Integer, String> USERS = Map.of(1, "Sara", 2, "Ali");

    static Optional<String> findUser(int id) {
        return Optional.ofNullable(USERS.get(id));
    }

    public static void main(String[] args) {
        String greeting = findUser(1)
            .map(name -> "سلام " + name)
            .orElse("کاربر پیدا نشد");
        System.out.println(greeting);

        findUser(99).ifPresentOrElse(
            name -> System.out.println("یافت شد: " + name),
            () -> System.out.println("چنین کاربری نیست")
        );
    }
}` },

    // ---------- JavaScript extra (6) ----------
    { id: 'js-memoize', title: 'ممویزیشن (Memoize)', lang: 'javascript', tags: ['performance', 'cache', 'utility'], desc: 'ذخیرهٔ نتیجهٔ تابع برای ورودی‌های تکراری؛ عالی برای محاسبات سنگین.', code: `function memoize(fn) {
  const cache = new Map();
  return function (...args) {
    const key = JSON.stringify(args);
    if (cache.has(key)) return cache.get(key);
    const result = fn.apply(this, args);
    cache.set(key, result);
    return result;
  };
}

const fib = memoize((n) => (n < 2 ? n : fib(n - 1) + fib(n - 2)));
console.log(fib(50)); // فوری، بدون انفجار بازگشتی` },
    { id: 'js-promise-pool', title: 'محدودکردن هم‌زمانی Promiseها', lang: 'javascript', tags: ['async', 'promise', 'api'], desc: 'اجرای دسته‌ای درخواست‌ها با سقف هم‌زمانی مشخص (Pool).', code: `async function promisePool(tasks, limit = 3) {
  const results = new Array(tasks.length);
  let index = 0;

  async function worker() {
    while (index < tasks.length) {
      const current = index++;
      results[current] = await tasks[current]();
    }
  }

  const workers = Array.from(
    { length: Math.min(limit, tasks.length) },
    () => worker(),
  );
  await Promise.all(workers);
  return results;
}

const urls = ['/a', '/b', '/c', '/d', '/e'];
const tasks = urls.map((u) => () => fetch(u).then((r) => r.json()));
const data = await promisePool(tasks, 2); // حداکثر ۲ درخواست هم‌زمان` },
    { id: 'js-flatten-deep', title: 'تخت‌کردن آرایهٔ تودرتو', lang: 'javascript', tags: ['array', 'recursion'], desc: 'flat داخلی و نسخهٔ دستی بازگشتی برای عمق دلخواه.', code: `const nested = [1, [2, [3, [4, 5]]], 6];

console.log(nested.flat(Infinity)); // [1, 2, 3, 4, 5, 6]

// نسخهٔ دستی:
function flatten(arr) {
  return arr.reduce(
    (acc, item) => acc.concat(Array.isArray(item) ? flatten(item) : item),
    [],
  );
}
console.log(flatten(nested));` },
    { id: 'js-shuffle', title: 'به‌هم‌ریختن آرایه (Shuffle)', lang: 'javascript', tags: ['array', 'random', 'algorithm'], desc: 'الگوریتم Fisher-Yates؛ بر زدن عادلانه و بدون تغییر آرایهٔ اصلی.', code: `function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const cards = ['A', 'K', 'Q', 'J', '10'];
console.log(shuffle(cards));
console.log(cards); // آرایهٔ اصلی دست‌نخورده است` },
    { id: 'js-slugify', title: 'ساخت اسلاگ از عنوان', lang: 'javascript', tags: ['string', 'url', 'persian'], desc: 'تبدیل عنوان فارسی/انگلیسی به اسلاگ مناسب URL.', code: `function slugify(text) {
  return text
    .trim()
    .toLowerCase()
    .replace(/[\\u200c\\u200d]/g, '-')        // نیم‌فاصله و ZWJ به خط تیره
    .replace(/[^\\w\\u0600-\\u06FF\\s-]/g, '') // حذف نشانه‌ها
    .replace(/[\\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

console.log(slugify('آموزش جاوااسکریپت از صفر!'));
// آموزش-جاوااسکریپت-از-صفر
console.log(slugify('Hello World 2026')); // hello-world-2026` },
    { id: 'js-once', title: 'اجرای فقط یک‌بار (once)', lang: 'javascript', tags: ['utility', 'function'], desc: 'تابع فقط بار اول اجرا می‌شود و بعد همان نتیجه را برمی‌گرداند.', code: `function once(fn) {
  let called = false;
  let result;
  return function (...args) {
    if (!called) {
      called = true;
      result = fn.apply(this, args);
    }
    return result;
  };
}

const init = once(() => {
  console.log('راه‌اندازی انجام شد');
  return 42;
});
console.log(init(), init(), init()); // پیام فقط یک‌بار چاپ می‌شود` },

    // ---------- Python extra (6) ----------
    { id: 'py-argparse-cli', title: 'ابزار خط فرمان با argparse', lang: 'python', tags: ['cli', 'argparse'], desc: 'ساخت CLI حرفه‌ای با آرگومان، فلگ و راهنمای خودکار (--help).', code: `import argparse


def main() -> None:
    parser = argparse.ArgumentParser(description="شمارش کلمات یک فایل")
    parser.add_argument("file", help="مسیر فایل متنی")
    parser.add_argument("-n", "--top", type=int, default=5,
                        help="چند کلمهٔ پرتکرار نشان داده شود")
    parser.add_argument("--lower", action="store_true",
                        help="همهٔ حروف کوچک شوند")
    args = parser.parse_args()

    text = open(args.file, encoding="utf-8").read()
    if args.lower:
        text = text.lower()
    print(f"{len(text.split())} کلمه، top={args.top}")


if __name__ == "__main__":
    main()` },
    { id: 'py-sqlite-crud', title: 'دیتابیس SQLite', lang: 'python', tags: ['sqlite', 'database'], desc: 'ساخت جدول و درج و خواندن رکورد با پارامتر امن (بدون SQL Injection).', code: `import sqlite3

conn = sqlite3.connect("app.db")
conn.row_factory = sqlite3.Row
cur = conn.cursor()

cur.execute("""
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        city TEXT
    )
""")
cur.execute("INSERT INTO users (name, city) VALUES (?, ?)", ("سارا", "تهران"))
conn.commit()

for row in cur.execute("SELECT * FROM users WHERE city = ?", ("تهران",)):
    print(row["id"], row["name"], row["city"])

conn.close()` },
    { id: 'py-regex-extract', title: 'استخراج با Regex', lang: 'python', tags: ['regex', 'string'], desc: 'پیداکردن ایمیل و شماره موبایل در متن با گروه‌های نام‌دار.', code: `import re

text = "تماس: sara.dev@example.com یا 09123456789 و ali@test.ir"

emails = re.findall(r"[\\w.+-]+@[\\w-]+\\.[\\w.]+", text)
phones = re.findall(r"09\\d{9}", text)
print(emails)
print(phones)

pattern = re.compile(r"(?P<year>\\d{4})-(?P<month>\\d{2})-(?P<day>\\d{2})")
m = pattern.search("تاریخ انتشار: 2026-12-24")
if m:
    print(m.groupdict())  # {'year': '2026', 'month': '12', 'day': '24'}` },
    { id: 'py-generator-chunks', title: 'ژنراتور و پردازش تکه‌ای', lang: 'python', tags: ['generator', 'yield', 'memory'], desc: 'پردازش دادهٔ بزرگ تکه‌تکه بدون بارگذاری همه‌چیز در حافظه.', code: `from collections.abc import Iterator


def chunks(items: list, size: int) -> Iterator[list]:
    for i in range(0, len(items), size):
        yield items[i:i + size]


def read_lines(path: str) -> Iterator[str]:
    with open(path, encoding="utf-8") as f:
        for line in f:
            yield line.strip()


nums = list(range(1, 11))
for chunk in chunks(nums, 3):
    print(chunk)  # [1,2,3] [4,5,6] [7,8,9] [10]` },
    { id: 'py-heapq-topk', title: 'بزرگ‌ترین‌ها با heapq', lang: 'python', tags: ['heapq', 'algorithm'], desc: 'پیداکردن K مقدار برتر بدون مرتب‌سازی کامل لیست بزرگ.', code: `import heapq

scores = [
    ("سارا", 18), ("علی", 20), ("مریم", 17),
    ("رضا", 19), ("زهرا", 20), ("امیر", 15),
]

top3 = heapq.nlargest(3, scores, key=lambda x: x[1])
print(top3)  # سه نمرهٔ برتر

nums = [5, 1, 9, 3, 7, 2]
print(heapq.nsmallest(2, nums))  # [1, 2]
print(heapq.nlargest(2, nums))   # [9, 7]` },
    { id: 'py-typeddict', title: 'TypedDict و تایپ‌هینت', lang: 'python', tags: ['typing', 'types'], desc: 'تعریف شکل دقیق دیکشنری برای گرفتن خطا با mypy قبل از اجرا.', code: `from typing import TypedDict


class User(TypedDict):
    id: int
    name: str
    active: bool


def greet(user: User) -> str:
    status = "فعال" if user["active"] else "غیرفعال"
    return f"سلام {user['name']} ({status})"


sara: User = {"id": 1, "name": "سارا", "active": True}
print(greet(sara))

# greet({"id": "یک", "name": "علی"})  # mypy خطا می‌گیرد` },
  ],

  // چیت‌شیت‌ها: هر دسته آرایه‌ای از ورودی‌های { cmd, descFa } است (همان شکل ورودی‌های data.js)؛
  // هنگام ادغام، برای دسته‌های جدید titleFa و icon از جدول CHEAT_META پایین فایل ساخته می‌شود.
  cheatsheets: {
    typescript: [
      { cmd: 'let x: string = "hi"', descFa: 'تعریف متغیر با نوع مشخص' },
      { cmd: 'const nums: number[] = [1, 2]', descFa: 'آرایه‌ای از عددها' },
      { cmd: 'let pair: [string, number]', descFa: 'تاپل: آرایه با طول و نوع ثابت' },
      { cmd: 'type ID = string | number', descFa: 'تایپ یونیون: یکی از چند نوع' },
      { cmd: 'interface User { id: number }', descFa: 'تعریف شکل آبجکت با interface' },
      { cmd: 'name?: string', descFa: 'فیلد اختیاری در interface' },
      { cmd: 'readonly id: number', descFa: 'فیلد فقط‌خواندنی' },
      { cmd: 'function f<T>(x: T): T', descFa: 'تابع جنریک' },
      { cmd: 'Partial<T> / Required<T>', descFa: 'همهٔ فیلدها اختیاری / الزامی' },
      { cmd: 'Pick<T, "a"> / Omit<T, "a">', descFa: 'انتخاب یا حذف چند فیلد از تایپ' },
      { cmd: 'Record<string, number>', descFa: 'آبجکت با کلید و مقدار تایپ‌دار' },
      { cmd: 'keyof T', descFa: 'یونیون کلیدهای یک تایپ' },
      { cmd: 'typeof value', descFa: 'گرفتن تایپ از روی یک مقدار' },
      { cmd: 'value as string', descFa: 'ادعای نوع (type assertion)؛ با احتیاط' },
      { cmd: 'x is User', descFa: 'گارد تایپ در خروجی تابع' },
      { cmd: 'unknown / never / void', descFa: 'نامعلوم امن / هرگز / بدون خروجی' },
      { cmd: 'enum Role { Admin, User }', descFa: 'تعریف enum' },
      { cmd: 'as const', descFa: 'ثابت‌کردن مقدار و تایپ آن (readonly عمیق)' },
      { cmd: 'Promise<User>', descFa: 'خروجی async با نوع مشخص' },
      { cmd: 'npx tsc --noEmit', descFa: 'فقط بررسی تایپ‌ها بدون تولید فایل' },
    ],
    nginx: [
      { cmd: 'server { listen 80; }', descFa: 'بلوک سرور روی پورت ۸۰' },
      { cmd: 'server_name example.com;', descFa: 'دامنه‌ای که این بلوک پاسخ می‌دهد' },
      { cmd: 'root /var/www/html;', descFa: 'پوشهٔ ریشهٔ فایل‌های سایت' },
      { cmd: 'index index.html;', descFa: 'فایل پیش‌فرض پوشه‌ها' },
      { cmd: 'location / { try_files $uri $uri/ =404; }', descFa: 'سرو فایل یا برگرداندن 404' },
      { cmd: 'location /api/ { proxy_pass http://localhost:3000; }', descFa: 'ریورس‌پروکسی به بک‌اند' },
      { cmd: 'proxy_set_header Host $host;', descFa: 'ارسال هاست اصلی به بک‌اند' },
      { cmd: 'proxy_set_header X-Real-IP $remote_addr;', descFa: 'ارسال IP واقعی کاربر به بک‌اند' },
      { cmd: 'return 301 https://$host$request_uri;', descFa: 'ریدایرکت دائمی به HTTPS' },
      { cmd: 'listen 443 ssl;', descFa: 'فعال‌کردن HTTPS روی پورت ۴۴۳' },
      { cmd: 'ssl_certificate /etc/ssl/cert.pem;', descFa: 'مسیر گواهی SSL' },
      { cmd: 'gzip on;', descFa: 'فشرده‌سازی پاسخ‌ها' },
      { cmd: 'client_max_body_size 20m;', descFa: 'حداکثر حجم آپلود' },
      { cmd: 'access_log /var/log/nginx/access.log;', descFa: 'مسیر لاگ دسترسی' },
      { cmd: 'error_page 404 /404.html;', descFa: 'صفحهٔ سفارشی خطای 404' },
      { cmd: 'add_header X-Frame-Options DENY;', descFa: 'افزودن هدر امنیتی به پاسخ' },
      { cmd: 'nginx -t', descFa: 'تست درستی کانفیگ قبل از ری‌لود' },
      { cmd: 'nginx -s reload', descFa: 'ری‌لود کانفیگ بدون قطعی' },
    ],
    postgresql: [
      { cmd: 'psql -U user -d dbname', descFa: 'اتصال به دیتابیس با psql' },
      { cmd: '\\l / \\dt / \\d users', descFa: 'لیست دیتابیس‌ها / جدول‌ها / ساختار جدول' },
      { cmd: 'CREATE TABLE users (id SERIAL PRIMARY KEY, name TEXT);', descFa: 'ساخت جدول با کلید خودافزایشی' },
      { cmd: 'INSERT INTO users (name) VALUES ($1) RETURNING id;', descFa: 'درج و برگرداندن id ساخته‌شده' },
      { cmd: 'SELECT * FROM users WHERE name ILIKE $1;', descFa: 'جست‌وجوی متنی بی‌تفاوت به بزرگی حروف' },
      { cmd: 'UPDATE users SET name = $1 WHERE id = $2;', descFa: 'به‌روزرسانی رکورد مشخص' },
      { cmd: 'DELETE FROM users WHERE id = $1;', descFa: 'حذف رکورد مشخص' },
      { cmd: 'ALTER TABLE users ADD COLUMN email TEXT UNIQUE;', descFa: 'افزودن ستون یکتا' },
      { cmd: 'CREATE INDEX idx ON users (email);', descFa: 'ایندکس برای جست‌وجوی سریع' },
      { cmd: 'SELECT COUNT(*) FROM users;', descFa: 'شمارش رکوردها' },
      { cmd: 'SELECT city, COUNT(*) FROM users GROUP BY city;', descFa: 'گروه‌بندی و شمارش هر گروه' },
      { cmd: 'SELECT * FROM a JOIN b ON b.a_id = a.id;', descFa: 'اتصال دو جدول' },
      { cmd: 'SELECT * FROM users ORDER BY created_at DESC LIMIT 10;', descFa: 'ده رکورد تازه‌تر' },
      { cmd: 'INSERT ... ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name;', descFa: 'آپسرت: درج یا به‌روزرسانی هنگام تعارض' },
      { cmd: 'BEGIN; ... COMMIT; / ROLLBACK;', descFa: 'تراکنش: ثبت نهایی یا برگرداندن' },
      { cmd: 'EXPLAIN ANALYZE SELECT ...;', descFa: 'بررسی پلن اجرای کوئری و زمان واقعی' },
      { cmd: 'SELECT now(), CURRENT_DATE;', descFa: 'زمان و تاریخ فعلی سرور' },
      { cmd: "SELECT data->>'name' FROM t;", descFa: 'خواندن فیلد از ستون JSONB' },
      { cmd: 'pg_dump dbname > backup.sql', descFa: 'بکاپ‌گرفتن از دیتابیس' },
      { cmd: 'psql dbname < backup.sql', descFa: 'بازیابی بکاپ' },
    ],
    vscode: [
      { cmd: 'Ctrl+Shift+P', descFa: 'پالت دستورها (Command Palette)' },
      { cmd: 'Ctrl+P', descFa: 'بازکردن سریع فایل با نام' },
      { cmd: 'Ctrl+Shift+F', descFa: 'جست‌وجو در همهٔ فایل‌های پروژه' },
      { cmd: 'Ctrl+`', descFa: 'باز و بسته‌کردن ترمینال داخلی' },
      { cmd: 'Ctrl+/', descFa: 'کامنت‌کردن خط یا انتخاب' },
      { cmd: 'Alt+Shift+F', descFa: 'فرمت‌کردن خودکار فایل' },
      { cmd: 'Ctrl+D', descFa: 'انتخاب نمونهٔ بعدی همان کلمه' },
      { cmd: 'Alt+Click', descFa: 'ساختن کرسر چندگانه' },
      { cmd: 'Alt+↑ / Alt+↓', descFa: 'جابه‌جایی خط به بالا یا پایین' },
      { cmd: 'Shift+Alt+↓', descFa: 'کپی‌کردن خط به پایین' },
      { cmd: 'Ctrl+Shift+K', descFa: 'حذف خط فعلی' },
      { cmd: 'F2', descFa: 'تغییر نام نماد در همه‌جا (Rename)' },
      { cmd: 'F12 / Ctrl+Click', descFa: 'رفتن به تعریف (Go to Definition)' },
      { cmd: 'Shift+F12', descFa: 'پیداکردن همهٔ ارجاع‌ها' },
      { cmd: 'Ctrl+Space', descFa: 'نمایش پیشنهادهای تکمیل کد' },
      { cmd: 'Ctrl+B', descFa: 'مخفی و آشکارکردن سایدبار' },
      { cmd: 'Ctrl+\\', descFa: 'تقسیم ویرایشگر به دو بخش' },
      { cmd: 'Ctrl+Z / Ctrl+Shift+Z', descFa: 'واگرد / ازسرگیری (Undo/Redo)' },
    ],
    'http-headers': [
      { cmd: 'Content-Type: application/json', descFa: 'نوع محتوای بدنهٔ درخواست یا پاسخ' },
      { cmd: 'Authorization: Bearer <token>', descFa: 'ارسال توکن احراز هویت' },
      { cmd: 'Accept: application/json', descFa: 'فرمت‌هایی که کلاینت قبول می‌کند' },
      { cmd: 'Cache-Control: max-age=3600', descFa: 'مدت کش‌شدن پاسخ (ثانیه)' },
      { cmd: 'Cache-Control: no-store', descFa: 'جلوگیری کامل از کش‌شدن' },
      { cmd: 'ETag: "abc123"', descFa: 'شناسهٔ نسخهٔ محتوا برای کش شرطی' },
      { cmd: 'If-None-Match: "abc123"', descFa: 'پرسش «اگر عوض نشده 304 بده»' },
      { cmd: 'Location: /login', descFa: 'مقصد ریدایرکت در پاسخ‌های 3xx' },
      { cmd: 'Set-Cookie: session=...; HttpOnly; Secure', descFa: 'ثبت کوکی امن در مرورگر' },
      { cmd: 'Cookie: session=...', descFa: 'ارسال کوکی‌ها از مرورگر به سرور' },
      { cmd: 'Access-Control-Allow-Origin: *', descFa: 'مجوز CORS برای خواندن پاسخ از دامنهٔ دیگر' },
      { cmd: 'Access-Control-Allow-Methods: GET, POST', descFa: 'متدهای مجاز در CORS' },
      { cmd: 'Content-Encoding: gzip', descFa: 'بدنه با gzip فشرده شده است' },
      { cmd: 'Accept-Language: fa-IR', descFa: 'زبان ترجیحی کاربر' },
      { cmd: 'User-Agent: Mozilla/5.0 ...', descFa: 'مشخصات مرورگر یا کلاینت' },
      { cmd: 'X-Content-Type-Options: nosniff', descFa: 'جلوگیری از حدس‌زدن نوع فایل توسط مرورگر' },
      { cmd: 'Strict-Transport-Security: max-age=31536000', descFa: 'اجبار HTTPS برای یک سال (HSTS)' },
    ],
    docker: [
      { cmd: 'docker build --no-cache -t myapp .', descFa: 'ساخت ایمیج بدون استفاده از کش لایه‌ها' },
      { cmd: 'docker tag myapp user/myapp:v1', descFa: 'برچسب‌زدن ایمیج برای انتشار' },
      { cmd: 'docker restart <id>', descFa: 'ری‌استارت کانتینر' },
      { cmd: 'docker kill <id>', descFa: 'توقف فوری کانتینر (SIGKILL)' },
      { cmd: 'docker cp <id>:/app/log.txt ./log.txt', descFa: 'کپی فایل از کانتینر به میزبان' },
      { cmd: 'docker stats', descFa: 'مصرف زندهٔ CPU و حافظهٔ کانتینرها' },
      { cmd: 'docker compose ps', descFa: 'وضعیت سرویس‌های compose' },
      { cmd: 'docker compose build', descFa: 'ساخت ایمیج سرویس‌های compose' },
      { cmd: 'docker compose exec web sh', descFa: 'ورود به شل سرویس در حال اجرا' },
      { cmd: 'docker compose restart web', descFa: 'ری‌استارت یک سرویس مشخص' },
      { cmd: 'docker image prune', descFa: 'حذف ایمیج‌های بدون برچسب (dangling)' },
      { cmd: 'docker volume prune', descFa: 'حذف والیوم‌های بلااستفاده (با احتیاط!)' },
    ],
  },

  templates: [
    {
      id: 'live-clock', titleFa: 'ساعت زنده',
      html: `<main class="box">
  <h1>ساعت زنده</h1>
  <p id="clock">--:--:--</p>
  <p id="date"></p>
  <button id="toggle">توقف</button>
</main>`,
      css: `body { font-family: Tahoma, sans-serif; direction: rtl; display: grid; place-items: center; min-height: 100vh; margin: 0; background: #10131f; color: #fff; }
.box { text-align: center; }
#clock { font-size: 4.5rem; font-weight: bold; margin: .5rem 0; font-variant-numeric: tabular-nums; color: #7ee0a3; }
#date { color: #aab; font-size: 1.1rem; }
button { margin-top: 1rem; padding: .6rem 1.6rem; border: 0; border-radius: 10px; background: #238636; color: #fff; cursor: pointer; font-size: 1rem; }
button:hover { background: #2ea043; }`,
      js: `const clock = document.getElementById('clock');
const dateEl = document.getElementById('date');
const toggle = document.getElementById('toggle');
const timeFmt = new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const dateFmt = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'full' });
let timer = null;

function tick() {
  const now = new Date();
  clock.textContent = timeFmt.format(now);
  dateEl.textContent = dateFmt.format(now);
}
function start() {
  tick();
  timer = setInterval(tick, 1000);
  toggle.textContent = 'توقف';
}
toggle.onclick = () => {
  if (timer) { clearInterval(timer); timer = null; toggle.textContent = 'ادامه'; }
  else start();
};
start();`,
    },
    {
      id: 'guess-number', titleFa: 'بازی حدس عدد',
      html: `<main class="box">
  <h1>بازی حدس عدد</h1>
  <p>یک عدد بین ۱ تا ۱۰۰ در ذهنم دارم. حدس بزن!</p>
  <form id="form">
    <input id="input" type="number" min="1" max="100" placeholder="حدس تو..." required>
    <button>بررسی</button>
  </form>
  <p id="message"></p>
  <p id="tries"></p>
  <button id="restart" hidden>بازی جدید</button>
</main>`,
      css: `body { font-family: Tahoma, sans-serif; direction: rtl; display: grid; place-items: center; min-height: 100vh; margin: 0; background: #f4f4fb; }
.box { text-align: center; background: #fff; padding: 2rem; border-radius: 20px; box-shadow: 0 12px 40px rgb(0 0 0 / .1); width: min(90vw, 380px); }
form { display: flex; gap: .5rem; }
input { flex: 1; padding: .6rem; border: 2px solid #ddd; border-radius: 10px; font-size: 1rem; text-align: center; }
button { padding: .6rem 1.2rem; border: 0; border-radius: 10px; background: #6c5ce7; color: #fff; cursor: pointer; font-size: 1rem; }
button:hover { background: #5848c2; }
#message { font-size: 1.2rem; font-weight: bold; min-height: 1.6em; }
#tries { color: #888; }`,
      js: `const form = document.getElementById('form');
const input = document.getElementById('input');
const message = document.getElementById('message');
const triesEl = document.getElementById('tries');
const restart = document.getElementById('restart');
const fa = new Intl.NumberFormat('fa-IR');
let target, tries;

function newGame() {
  target = Math.floor(Math.random() * 100) + 1;
  tries = 0;
  message.textContent = '';
  triesEl.textContent = '';
  input.value = '';
  input.disabled = false;
  restart.hidden = true;
  input.focus();
}
form.onsubmit = (e) => {
  e.preventDefault();
  const guess = Number(input.value);
  tries++;
  triesEl.textContent = 'تلاش‌ها: ' + fa.format(tries);
  if (guess === target) {
    message.textContent = '🎉 آفرین! در ' + fa.format(tries) + ' تلاش پیداش کردی.';
    input.disabled = true;
    restart.hidden = false;
  } else if (guess < target) {
    message.textContent = '⬆️ بزرگ‌تره!';
  } else {
    message.textContent = '⬇️ کوچک‌تره!';
  }
  input.select();
};
restart.onclick = newGame;
newGame();`,
    },
    {
      id: 'bar-chart', titleFa: 'نمودار میله‌ای (Canvas)',
      html: `<main class="box">
  <h1>فروش ماهانه</h1>
  <canvas id="chart" width="560" height="340"></canvas>
  <button id="random">دادهٔ تصادفی</button>
</main>`,
      css: `body { font-family: Tahoma, sans-serif; direction: rtl; display: grid; place-items: center; min-height: 100vh; margin: 0; background: #f4f4fb; }
.box { text-align: center; background: #fff; padding: 1.5rem; border-radius: 20px; box-shadow: 0 12px 40px rgb(0 0 0 / .1); }
canvas { max-width: 90vw; height: auto; }
button { margin-top: 1rem; padding: .6rem 1.4rem; border: 0; border-radius: 10px; background: #238636; color: #fff; cursor: pointer; font-size: 1rem; }
button:hover { background: #2ea043; }`,
      js: `const canvas = document.getElementById('chart');
const ctx = canvas.getContext('2d');
const months = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور'];
const fa = new Intl.NumberFormat('fa-IR');
let data = [42, 68, 55, 90, 73, 110];

function draw() {
  const W = canvas.width, H = canvas.height;
  const pad = 44, chartH = H - pad * 2;
  const max = Math.max(...data) * 1.15;
  const slot = (W - pad * 2) / data.length;
  const barW = slot * 0.55;
  ctx.clearRect(0, 0, W, H);
  ctx.font = '14px Tahoma';
  ctx.textAlign = 'center';

  // محورها
  ctx.strokeStyle = '#ccc';
  ctx.beginPath();
  ctx.moveTo(pad, pad);
  ctx.lineTo(pad, H - pad);
  ctx.lineTo(W - pad, H - pad);
  ctx.stroke();

  data.forEach((value, i) => {
    const h = (value / max) * chartH;
    const x = pad + i * slot + (slot - barW) / 2;
    const y = H - pad - h;
    ctx.fillStyle = '#238636';
    ctx.fillRect(x, y, barW, h);
    ctx.fillStyle = '#333';
    ctx.fillText(fa.format(value), x + barW / 2, y - 8);
    ctx.fillText(months[i], x + barW / 2, H - pad + 24);
  });
}
document.getElementById('random').onclick = () => {
  data = data.map(() => Math.floor(Math.random() * 100) + 15);
  draw();
};
draw();`,
    },
    {
      id: 'pomodoro', titleFa: 'تایمر تمرکز (پومودورو)',
      html: `<main class="box">
  <h1>تایمر تمرکز</h1>
  <p id="mode">تمرکز</p>
  <p id="time">۲۵:۰۰</p>
  <div class="row">
    <button id="start">شروع</button>
    <button id="reset">از اول</button>
  </div>
  <p id="rounds">دوره‌های کامل: ۰</p>
</main>`,
      css: `body { font-family: Tahoma, sans-serif; direction: rtl; display: grid; place-items: center; min-height: 100vh; margin: 0; background: #1a1023; color: #fff; }
.box { text-align: center; }
#mode { font-size: 1.3rem; color: #c9a7eb; margin: 0; }
#time { font-size: 5rem; font-weight: bold; margin: .5rem 0; font-variant-numeric: tabular-nums; }
.row { display: flex; gap: .5rem; justify-content: center; }
button { padding: .7rem 1.8rem; border: 0; border-radius: 10px; background: #6c5ce7; color: #fff; cursor: pointer; font-size: 1rem; }
button:hover { background: #5848c2; }
#rounds { color: #aab; }`,
      js: `const timeEl = document.getElementById('time');
const modeEl = document.getElementById('mode');
const roundsEl = document.getElementById('rounds');
const startBtn = document.getElementById('start');
const fa = new Intl.NumberFormat('fa-IR', { minimumIntegerDigits: 2 });
const FOCUS = 25 * 60, BREAK = 5 * 60;
let remaining = FOCUS, timer = null, rounds = 0, focusing = true;

function render() {
  const m = Math.floor(remaining / 60), s = remaining % 60;
  timeEl.textContent = fa.format(m) + ':' + fa.format(s);
  modeEl.textContent = focusing ? 'تمرکز' : 'استراحت';
  roundsEl.textContent = 'دوره‌های کامل: ' + fa.format(rounds);
}
function tick() {
  remaining--;
  if (remaining < 0) {
    if (focusing) rounds++;
    focusing = !focusing;
    remaining = focusing ? FOCUS : BREAK;
  }
  render();
}
startBtn.onclick = () => {
  if (timer) {
    clearInterval(timer); timer = null;
    startBtn.textContent = 'ادامه';
  } else {
    timer = setInterval(tick, 1000);
    startBtn.textContent = 'توقف';
  }
};
document.getElementById('reset').onclick = () => {
  clearInterval(timer); timer = null;
  focusing = true; remaining = FOCUS; rounds = 0;
  startBtn.textContent = 'شروع';
  render();
};
render();`,
    },
  ],

  // متن‌های تایپ؛ شکل هر آیتم مثل typingSnippets در data.js است.
  typing: [
    { id: 'type-ts-interface', titleFa: 'اینترفیس تایپ‌اسکریپت', lang: 'typescript', code: `interface User {
  id: number;
  name: string;
  email?: string;
}

function greet(user: User): string {
  return 'سلام ' + user.name;
}

const sara: User = { id: 1, name: 'سارا' };
console.log(greet(sara));` },
    { id: 'type-go-func', titleFa: 'تابع و خطا در Go', lang: 'go', code: `package main

import (
	"errors"
	"fmt"
)

func divide(a, b float64) (float64, error) {
	if b == 0 {
		return 0, errors.New("division by zero")
	}
	return a / b, nil
}

func main() {
	result, err := divide(10, 4)
	if err != nil {
		fmt.Println("error:", err)
		return
	}
	fmt.Println(result)
}` },
    { id: 'type-rust-main', titleFa: 'برنامهٔ Rust', lang: 'rust', code: `fn main() {
    let numbers = vec![1, 2, 3, 4, 5];
    let doubled: Vec<i32> = numbers
        .iter()
        .map(|n| n * 2)
        .collect();
    println!("{:?}", doubled);

    let total: i32 = numbers.iter().sum();
    println!("total = {total}");
}` },
    { id: 'type-php-class', titleFa: 'کلاس PHP', lang: 'php', code: `<?php
class Product {
    public function __construct(
        private string $name,
        private int $price,
    ) {}

    public function label(): string {
        return $this->name . ': ' . number_format($this->price);
    }
}

$mouse = new Product('ماوس', 800000);
echo $mouse->label() . PHP_EOL;` },
    { id: 'type-java-main', titleFa: 'کلاس Java', lang: 'java', code: `import java.util.List;

public class Main {
    public static void main(String[] args) {
        List<String> names = List.of("Sara", "Ali", "Maryam");
        for (String name : names) {
            System.out.println("Hello " + name);
        }
        long count = names.stream()
            .filter(n -> n.length() > 3)
            .count();
        System.out.println(count);
    }
}` },
    { id: 'type-css-grid', titleFa: 'گرید CSS', lang: 'css', code: `.gallery {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 1rem;
  padding: 1rem;
}

.gallery img {
  width: 100%;
  aspect-ratio: 4 / 3;
  object-fit: cover;
  border-radius: 12px;
}` },
  ],
};

// عنوان و آیکون دسته‌های چیت‌شیت جدید (همان شکل { titleFa, icon, entries } در data.js)
const CHEAT_META = {
  typescript: { titleFa: 'تایپ‌اسکریپت', icon: '🔷' },
  nginx: { titleFa: 'انجین‌ایکس', icon: '🌐' },
  postgresql: { titleFa: 'پستگرس‌کیو‌ال', icon: '🐘' },
  vscode: { titleFa: 'وی‌اس‌کد', icon: '💻' },
  'http-headers': { titleFa: 'هدرهای HTTP', icon: '📨' },
  docker: { titleFa: 'داکر', icon: '🐳' },
};

// ادغام در CLData موجود (اگر data.js قبلاً لود شده باشد).
// در Node که window وجود ندارد، این بخش رد می‌شود و فقط export داریم.
if (typeof window !== 'undefined' && window.CLData) {
  const target = window.CLData;

  const mergeById = (key, items) => {
    if (!Array.isArray(target[key])) target[key] = [];
    const seen = new Set(target[key].map((item) => item && item.id));
    for (const item of items) {
      if (!seen.has(item.id)) {
        target[key].push(item);
        seen.add(item.id);
      }
    }
  };

  mergeById('snippets', additions.snippets);
  mergeById('templates', additions.templates);
  // کلید متن‌های تایپ در data.js برابر typingSnippets است.
  mergeById('typingSnippets', additions.typing);

  if (!target.cheatsheets || typeof target.cheatsheets !== 'object') {
    target.cheatsheets = {};
  }
  for (const [category, entries] of Object.entries(additions.cheatsheets)) {
    const existing = target.cheatsheets[category];
    if (!existing) {
      const meta = CHEAT_META[category] || { titleFa: category, icon: '📌' };
      target.cheatsheets[category] = {
        titleFa: meta.titleFa,
        icon: meta.icon,
        entries: [...entries],
      };
    } else if (Array.isArray(existing)) {
      const seen = new Set(existing.map((e) => e && e.cmd));
      for (const entry of entries) {
        if (!seen.has(entry.cmd)) existing.push(entry);
      }
    } else {
      if (!Array.isArray(existing.entries)) existing.entries = [];
      const seen = new Set(existing.entries.map((e) => e && e.cmd));
      for (const entry of entries) {
        if (!seen.has(entry.cmd)) {
          existing.entries.push(entry);
          seen.add(entry.cmd);
        }
      }
    }
  }
}

export { additions };
export default additions;

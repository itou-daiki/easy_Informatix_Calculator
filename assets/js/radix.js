// 入力を数値型に丸めず、符号と絶対値の分数に分ける。指数表記は10進のときだけ許す。
function readRatio(input, base, allowExponent = false) {
    const allowed = '0123456789ABCDEF'.slice(0, base);
    const exponent = allowExponent && base === 10 ? '(?:E([+-]?[0-9]+))?' : '';
    const pattern = new RegExp(`^([+-]?)([${allowed}]*)(?:\\.([${allowed}]*))?${exponent}$`);
    if (input.length > 1200) return null;
    const match = pattern.exec(input.toUpperCase());
    if (!match || (!match[2] && !match[3])) return null;
    const [, sign, whole, tail = '', power = '0'] = match;
    const scale = tail.length - Number(power);
    if (Math.abs(scale) > 1600) return null;
    const prefix = { 2: '0b', 8: '0o', 10: '', 16: '0x' }[base];
    return {
        sign: Number(sign === '-'),
        n: BigInt(prefix + whole + tail) * BigInt(base) ** BigInt(Math.max(0, -scale)),
        d: BigInt(base) ** BigInt(Math.max(0, scale))
    };
}

// 表記が終わるかは分母で決まる。途中で表示を止めた場合と循環を区別する。
function terminates(n, d, base) {
    function gcd(a, b) {
        while (b) [a, b] = [b, a % b];
        return a;
    }
    let rest = d / gcd(n, d);
    while (rest > 1n) {
        const factor = gcd(rest, BigInt(base));
        if (factor === 1n) return false;
        rest /= factor;
    }
    return true;
}

// ここで扱う分母は2と5の積のため十進で必ず有限になる。
function decimalDigits(n, d, grouped = false) {
    const whole = n / d;
    const integer = grouped ? whole.toLocaleString('ja-JP') : String(whole);
    let rest = n % d;
    if (!rest) return integer;
    let digits = '';
    while (rest) {
        rest *= 10n;
        digits += rest / d;
        rest %= d;
    }
    return integer + '.' + digits;
}

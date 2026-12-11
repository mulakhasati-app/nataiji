// إعدادات التطبيق — عدّل القيم هنا فقط (هذا الملف عام، لا تضع فيه أسراراً)
window.CONFIG = {
  APP_NAME: 'نتائجي',
  // السعر كما يظهر في صفحة الشراء
  PRICE_TEXT: '200 أوقية جديدة للسنة الدراسية',
  // رقم واتساب المالك الذي تصله صور الدفع (بصيغة دولية بلا + ولا أصفار، مثال موريتانيا: 222XXXXXXXX)
  OWNER_WA: '22231105620',
  // طرق الدفع: الاسم + الرقم (تظهر في صفحة الشراء مع زر نسخ)
  PAY: [
    { name: 'بنكيلي (تحويل)', number: '31105620' }
  ],
  // خادم استقبال صور الدفع (المفتاح عام بطبيعته)
  SUPABASE_URL: 'https://uoarunrfazbmcoriiktd.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_dqhQcVap2XmHZai5t-jJ3g_nlXeVIiM',
  // آخر يوم صلاحية يُقترح عند إصدار التفعيل (السنة الدراسية)
  DEFAULT_EXPIRY: '2027-09-30',
  // حدود النسخة التجريبية المجانية
  TRIAL: { classes: 1, students: 5 },
  // المفتاح العام للتحقق من رموز التفعيل (عام بطبيعته؛ المفتاح الخاص عندك وحدك)
  PUBLIC_KEY: { kty: 'EC', crv: 'P-256', x: 'B7vEF5sV1AAtFH7CIj0ekefEKNjvWo3_YN2hRQzRyPQ', y: 'ypBoRLwo8HAqGL0WEAEIpyO1_ZG5jFmPW9v_IMHYuqU' }
};

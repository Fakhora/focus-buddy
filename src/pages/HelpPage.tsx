import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, CircleHelp, Coffee, Camera, Volume2 } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { BackButton, Badge, Card } from '../components/ui';
import { common } from '../i18n';
import { cn } from '../lib/cn';

interface Faq { q: string; a: string }

const faqs: Faq[] = [
  {
    q: 'Do I need a camera to use Focus Buddy?',
    a: 'No. The camera is completely optional. Without it you get a reliable timer, companion dialogue, tea breaks and progress charts. Activity labels stay "Unknown" — which means no judgement, not a penalty.',
  },
  {
    q: 'Will I be marked as distracted if I look at my notebook?',
    a: 'Never by itself. In Paper & Pen mode, looking down is expected and face absence is not scored. In Screen and Mixed modes only sustained absence may become a "possible interruption", and you can correct every label manually.',
  },
  {
    q: 'What exactly can the camera observe?',
    a: 'Only whether a face is visible, plus a very rough head-position value used to give you extra grace time. There is no facial recognition, emotion detection, gender inference, identity database, recording or upload. Frames are processed locally and discarded.',
  },
  {
    q: 'My voice is not speaking. What can I do?',
    a: 'Check that Voice is on in Settings and Quiet mode is off. Speech depends on your browser and operating system having a voice installed; the Arabic voice is not available everywhere. Dialogue always appears as text, so nothing is lost when voice is unavailable.',
  },
  {
    q: 'The camera failed to start.',
    a: 'Allow camera permission in your browser address bar, make sure another app is not using it, and use localhost or HTTPS. If it still fails, just stay in timer-only mode — every core feature works without a camera.',
  },
  {
    q: 'How do I stop the camera immediately?',
    a: 'Press "Stop camera now" in the Camera panel. That releases the camera track at once. You can also end the session, which stops tracking automatically.',
  },
  {
    q: 'Can I turn off the tea animations or voice lines?',
    a: 'Yes. Use Settings → Appearance for tea animations and quiet tea, and Settings → Voice & companion for voice and quiet mode. Tea still works in a simple, silent form.',
  },
  {
    q: 'Is there a public leaderboard or shared room?',
    a: 'The optional leaderboard ranks completed planned sessions fairly — not hours — and shows no private details. "Who\'s studying" is opt-in. Group rooms for the same subject are private to their members and are chat-only. Presence expires after two minutes.',
  },
  {
    q: 'Where is my data stored?',
    a: 'Accounts, sessions and group chat live on the Node backend in SQLite; sign-in is a 20-hour HttpOnly cookie. Notes, activity labels and camera frames stay on this device. You can export your data as JSON or delete your account from Profile.',
  },
  {
    q: 'What happens when my planned time ends?',
    a: 'Your buddy gently asks once: finish, add 15 minutes, or take a break. Sessions never stop silently and never punish you for needing extra time.',
  },
];

const arabicFaqs: Faq[] = [
  {
    q: 'هل الكاميرا مطلوبة علشان أستخدم التطبيق؟',
    a: 'لا. الكاميرا اختيارية تمامًا. من غيرها هتلاقي تايمر ورفيق ومشروب شاي ورسوم تقدّم. تصنيفات النشاط هتفضل «غير معروف»، وده معناه عدم إصدار حكم مش عقوبة.',
  },
  {
    q: 'هيتسجّل عليّ إنني مشتت لو باص على دفتري؟',
    a: 'أبدًا لوحده. في وضع «ورقة وقلم» النظر لأسفل متوقع ومش بنقيّم غياب الوجه. في الوضعين التانيين، الغياب الطويل بس ممكن يتسجّل كـ «انقطاع محتمل»، وتقدر تصحّح كل تصنيف بنفسك.',
  },
  {
    q: 'الكاميرا بتلاحظ إيه بالظبط؟',
    a: 'هل فيه وجه ظاهر ولا لا، ومعها تقدير خفيف لوضع الراس علشان نديك وقت أطول قبل أي تصنيف. مفيش تعرف على وجوه أو مشاعر أو نوع أو قاعدة بيانات أو تسجيل أو رفع. المعالجة كلها على جهازك.',
  },
  {
    q: 'الصوت مش شغال، أعمل إيه؟',
    a: 'تأكد إن الصوت مفتوح في الإعدادات ووضع الهدوء مطفي. الصوت بيعتمد على المتصفح ونظام التشغيل، والصوت العربي مش متوفر في كل مكان. الكلام هيظهر كنص على أي حال، فمفيش حاجة تضيع.',
  },
  {
    q: 'الكاميرا فشلت في التشغيل.',
    a: 'سمح بإذن الكاميرا من شريط العنوان، وتأكد إن تطبيق تاني مش بيستخدمها، واستخدم localhost أو HTTPS. لو فضلت مش شغالة، كمل في وضع التايمر — كل الوظائف الأساسية شغالة من غير كاميرا.',
  },
  {
    q: 'إزاي أوقف الكاميرا فورًا؟',
    a: 'اضغط «أوقف الكاميرا الآن» في لوحة الكاميرا. ده بيحرر الكاميرا على طول. كمان إنهاء الجلسة بيوقف التتبع تلقائيًا.',
  },
  {
    q: 'أقدر أطفّي حركات الشاي أو كلام الرفيق؟',
    a: 'أيوه. من الإعدادات → المظهر للحركات والشاي الهادئ، ومن الإعدادات → الصوت والرفيق للصوت ووضع الهدوء. الشاي هيشتغل بشكل بسيط وصامت كمان.',
  },
  {
    q: 'فيه ترتيب عام أو غرفة مشتركة؟',
    a: 'لوحة الترتيب اختيارية وبترتّب الجلسات المخططة اللي اكملت بعدل، مش عدد الساعات، ومن غير بيانات خاصة. «مين بيداكر» اختياري. غرف المجموعة للمادة نفسها خاصة بأعضائها ومفيهاش غير محادثة. الحضور بينتهي بعد دقيقتين.',
  },
  {
    q: 'فين بياناتي المخزنة؟',
    a: 'الحسابات والجلسات ومحادثات المجموعات على خادم Node في SQLite، والدخول بكوكي آمن مدته 20 ساعة. الملاحظات وتصنيفات النشاط وصور الكاميرا بتفضل على جهازك. تقدر تصدر بياناتك JSON أو تحذف حسابك من البروفايل.',
  },
  {
    q: 'هيحصل إيه لما الوقت المخطط يخلص؟',
    a: 'الرفيق هيقولك مرة واحدة بلطف: نخلص، نزود 15 دقيقة، أو ناخد استراحة. الجلسات مش بتتوقف من غير تنبيه، ومش بيعاقبك على إنك احتجت وقت أكتر.',
  },
];

export function HelpPage() {
  const { t, lang } = useApp();
  const [open, setOpen] = useState<number | null>(0);
  const list = lang === 'ar' ? arabicFaqs : faqs;

  // Remember scroll position when leaving, restore it when coming back.
  const scrollKey = 'focus-buddy-help-scroll';
  useEffect(() => {
    const saved = Number(window.sessionStorage.getItem(scrollKey) || 0);
    if (saved > 0) window.scrollTo({ top: saved, behavior: 'auto' });
    return () => { window.sessionStorage.setItem(scrollKey, String(window.scrollY)); };
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <BackButton className="mb-4" />
      <div className="mb-8">
        <Badge tone="primary" icon={<CircleHelp size={13} />}>{t('We are here to help')}</Badge>
        <h1 className="mt-4 text-3xl font-black text-ink sm:text-4xl">{t('Help & FAQ')}</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
          {t('Quick answers about the camera, voice, fair focus and your data.')}
        </p>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        {[
          { icon: Camera, label: t('Camera optional'), body: t('Starts only with your permission.') },
          { icon: Volume2, label: t('Voice fallback'), body: t('Every line also appears as text.') },
          { icon: Coffee, label: t('Tea is skippable'), body: t('Never forced, never punished.') },
        ].map(({ icon: Icon, label, body }) => (
          <Card key={label} className="p-4">
            <Icon size={19} className="text-primary" />
            <p className="mt-3 text-sm font-black text-ink">{label}</p>
            <p className="mt-1 text-xs text-muted">{body}</p>
          </Card>
        ))}
      </div>

      <div className="space-y-2">
        {list.map((item, index) => {
          const expanded = open === index;
          return (
            <Card key={item.q} className="overflow-hidden p-0">
              <button
                onClick={() => setOpen(expanded ? null : index)}
                aria-expanded={expanded}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-start"
              >
                <span className="text-sm font-black text-ink">{item.q}</span>
                <ChevronDown size={18} className={cn('shrink-0 text-muted transition-transform', expanded && 'rotate-180')} />
              </button>
              {expanded && <div className="border-t border-line px-5 py-4 text-sm leading-relaxed text-muted">{item.a}</div>}
            </Card>
          );
        })}
      </div>

      <Card tone="accent" className="mt-6 p-6">
        <h2 className="text-base font-black text-ink">{t('Still stuck?')}</h2>
        <p className="mt-2 text-xs leading-relaxed text-muted">{t(common.demoHint)}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to="/privacy" className="rounded-full bg-surface px-4 py-2 text-xs font-bold text-ink">{t('Read the privacy policy')}</Link>
          <Link to="/signup" className="rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-ink">{t('Get started')}</Link>
        </div>
      </Card>
    </div>
  );
}

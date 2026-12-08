import { useState, useEffect, useCallback } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db, getFriendlyFirebaseError } from '../lib/firebase';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Truck, RefreshCw, Ruler, HelpCircle, Mail, Shield, Lock, Phone, MapPin, Instagram, AlertCircle } from 'lucide-react';

interface PolicyPageProps {
  type?: string;
}

const DEFAULT_POLICY_CONTENT: Record<string, string> = {
  shipping: `SHIPPING & DELIVERY POLICY

• Lagos Standard Delivery: 1–2 business days (₦3,500)
• Lagos Express Same-Day Dispatch: Orders placed before 12:00 PM WAT (₦6,000)
• Interstate Nationwide Delivery: 3–5 business days across Nigeria via DHL / GIG Logistics (₦6,500)
• Free Standard Shipping on orders of ₦150,000 and above.
• Store Pickup (Lekki, Lagos): Available free of charge once order is marked Ready for Pickup.`,
  returns: `RETURNS & EXCHANGES POLICY

• Eligibility: Unworn, unwashed items with original tags intact may be returned or exchanged within 7 days of delivery.
• Size Exchanges: Free first-time size exchange within Lagos (subject to stock availability).
• Non-Returnable Items: Underwear, socks, water bottles, and discounted sale items unless defective on arrival.
• How to Initiate: Reach out via our Contact page or WhatsApp with your Order ID and photos if reporting a defect.`,
  'size-guide': `RELENTLESS.NG SIZE GUIDE

TOPS & COMPRESSION FIT (CHEST / LENGTH):
• S: Chest 36–38" (91–96 cm) | Length 27"
• M: Chest 39–41" (99–104 cm) | Length 28"
• L: Chest 42–44" (107–112 cm) | Length 29"
• XL: Chest 45–47" (114–119 cm) | Length 30"
• XXL: Chest 48–50" (122–127 cm) | Length 31"

BOTTOMS & SHORTS (WAIST):
• S: 28–30" | M: 31–33" | L: 34–36" | XL: 37–39" | XXL: 40–42"

Note: Our Compression line is engineered for a snug, second-skin athletic fit. Size up if you prefer a looser feel.`,
  faq: `FREQUENTLY ASKED QUESTIONS

Q: How do I track my order?
A: Visit the Track Order / Orders page in the top menu and enter your Order ID along with your email or phone number.

Q: What payment methods do you accept?
A: We accept direct Bank Transfer (with instant transfer reference upload at checkout) and Pay on Delivery / WhatsApp confirmation for eligible Lagos orders.

Q: How long does delivery take?
A: 1–2 business days within Lagos and 3–5 business days nationwide across Nigeria.

Q: Are your gym tees true to size?
A: Yes. Oversized pump covers feature a relaxed boxy cut; compression tees feature a tight athletic fit.`,
  privacy: `PRIVACY POLICY

We collect only the information needed to fulfill your orders, verify payments, arrange delivery, and support your account (name, email, phone number, and delivery address). We never sell or rent your personal data to third parties.`,
  terms: `TERMS OF SERVICE

By placing an order on Relentless.ng, you agree to provide accurate delivery and contact information. All prices are listed in Nigerian Naira (₦). Orders remain pending until payment or WhatsApp confirmation is verified.`
};

export default function PolicyPage({ type: propType }: PolicyPageProps) {
  const { type: paramType } = useParams();
  const resolvedType = propType || paramType || 'shipping';
  const [content, setContent] = useState('');
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const policyConfig: Record<string, { title: string; icon: any; field: string }> = {
    shipping: { title: 'Shipping Policy', icon: Truck, field: 'shippingPolicy' },
    returns: { title: 'Returns & Exchanges', icon: RefreshCw, field: 'returnsPolicy' },
    'size-guide': { title: 'Size Guide', icon: Ruler, field: 'sizeGuide' },
    faq: { title: 'FAQs', icon: HelpCircle, field: 'faqs' },
    contact: { title: 'Contact Us', icon: Mail, field: 'address' },
    privacy: { title: 'Privacy Policy', icon: Shield, field: 'privacyPolicy' },
    terms: { title: 'Terms of Service', icon: Lock, field: 'termsOfService' }
  };

  const currentPolicy = policyConfig[resolvedType];

  const fetchContent = useCallback(async () => {
    if (!currentPolicy) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const docSnap = await getDoc(doc(db, 'settings', 'global'));
      if (docSnap.exists()) {
        const data = docSnap.data();
        setSettings(data);
        setContent(data[currentPolicy.field] || DEFAULT_POLICY_CONTENT[resolvedType] || '');
      } else {
        setContent(DEFAULT_POLICY_CONTENT[resolvedType] || '');
      }
    } catch (err) {
      console.error('Error loading policy content:', err);
      setError(getFriendlyFirebaseError(err, 'Could not load latest store policy settings. Showing standard policy.'));
      setContent(DEFAULT_POLICY_CONTENT[resolvedType] || '');
    } finally {
      setLoading(false);
    }
  }, [resolvedType, currentPolicy]);

  useEffect(() => {
    fetchContent();
    window.scrollTo(0, 0);
  }, [fetchContent]);

  if (!currentPolicy) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-24 text-center">
        <h1 className="text-4xl font-black uppercase italic tracking-tighter mb-4">Page Not Found</h1>
        <p className="text-gray-500 text-sm uppercase tracking-widest mb-8">The requested page could not be found.</p>
        <Link to="/" className="inline-block px-8 py-3 bg-black text-white font-black uppercase tracking-widest text-xs">
          Back to Store
        </Link>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-black"></div>
      </div>
    );
  }

  const email = settings?.email || 'relentless.ng25@gmail.com';
  const whatsappDigits = (settings?.whatsappNumber || '2348147106292').replace(/\D/g, '');
  const whatsapp = settings?.whatsappNumber ? `+${whatsappDigits}` : '+234 814 710 6292';
  const address = settings?.address || 'Lagos, Nigeria';
  const Icon = currentPolicy.icon;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
      <Link to="/" className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest mb-12 hover:opacity-70 transition-opacity">
        <ArrowLeft className="w-4 h-4" /> Back to Store
      </Link>

      {error && (
        <div className="mb-8 p-4 bg-amber-50 border-2 border-amber-400 text-amber-900 text-xs font-bold flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={fetchContent} className="underline uppercase font-black shrink-0">Retry</button>
        </div>
      )}

      <div className="flex items-center gap-6 mb-12">
        <div className="w-16 h-16 bg-black text-white rounded-full flex items-center justify-center shrink-0">
          <Icon className="w-8 h-8" />
        </div>
        <h1 className="text-3xl sm:text-5xl font-black uppercase italic tracking-tighter">{currentPolicy.title}</h1>
      </div>

      {resolvedType === 'contact' ? (
        <div className="space-y-8">
          <div className="grid sm:grid-cols-2 gap-6">
            <div className="bg-white border-2 border-black p-8 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 bg-black text-white">
                  <Mail className="w-5 h-5" />
                </div>
                <h3 className="font-black uppercase tracking-widest text-sm">Email Support</h3>
              </div>
              <p className="text-xs text-gray-500 uppercase tracking-widest mb-3">Drop us a line anytime:</p>
              <a
                href={`mailto:${email}`}
                className="text-base font-black text-black hover:underline break-all"
              >
                {email}
              </a>
            </div>

            <div className="bg-white border-2 border-black p-8 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 bg-black text-white">
                  <Phone className="w-5 h-5" />
                </div>
                <h3 className="font-black uppercase tracking-widest text-sm">WhatsApp / Phone</h3>
              </div>
              <p className="text-xs text-gray-500 uppercase tracking-widest mb-3">Direct order assistance:</p>
              <a
                href={`https://wa.me/${whatsappDigits}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-base font-black text-black hover:underline"
              >
                {whatsapp}
              </a>
            </div>

            <div className="bg-white border-2 border-black p-8 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 bg-black text-white">
                  <MapPin className="w-5 h-5" />
                </div>
                <h3 className="font-black uppercase tracking-widest text-sm">Headquarters</h3>
              </div>
              <p className="text-xs text-gray-500 uppercase tracking-widest mb-3">Operating from:</p>
              <p className="text-base font-black text-black">{address}</p>
            </div>

            <div className="bg-white border-2 border-black p-8 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 bg-black text-white">
                  <Instagram className="w-5 h-5" />
                </div>
                <h3 className="font-black uppercase tracking-widest text-sm">Social Media</h3>
              </div>
              <p className="text-xs text-gray-500 uppercase tracking-widest mb-3">Follow & tag us:</p>
              <a
                href={`https://instagram.com/${(settings?.instagram || 'relentless.ng').replace('@', '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-base font-black text-black hover:underline"
              >
                @{(settings?.instagram || 'relentless.ng').replace('@', '')}
              </a>
            </div>
          </div>

          {content && content !== address && (
            <div className="bg-white border-2 border-black p-8 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
              <div className="prose max-w-none font-medium text-gray-700 whitespace-pre-wrap">
                {content}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white border-2 border-black p-8 sm:p-12 shadow-[12px_12px_0px_0px_rgba(0,0,0,1)]">
          <div className="prose prose-lg max-w-none">
            {content ? (
              <div className="whitespace-pre-wrap font-medium leading-relaxed text-gray-700">
                {content}
              </div>
            ) : (
              <div className="text-gray-400 italic py-12 text-center uppercase tracking-widest text-xs">
                Content is currently being updated by the Relentless team.
              </div>
            )}
          </div>
        </div>
      )}

      <div className="mt-16 p-8 bg-brand-accent text-brand-ink border-2 border-black flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-black uppercase italic mb-1">Still have questions?</h3>
          <p className="text-sm font-bold uppercase tracking-tight">Our team is here to help you stay relentless.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <a
            href={`https://wa.me/${whatsappDigits}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block px-6 py-3 bg-[#25D366] text-white font-black uppercase tracking-widest text-xs hover:opacity-90 transition-opacity"
          >
            Chat on WhatsApp
          </a>
          <a
            href={`mailto:${email}`}
            className="inline-block px-6 py-3 bg-black text-white font-black uppercase tracking-widest text-xs hover:bg-gray-800 transition-colors"
          >
            Email Support
          </a>
        </div>
      </div>
    </div>
  );
}

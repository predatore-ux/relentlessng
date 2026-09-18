import { useState, useEffect } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Truck, RefreshCw, Ruler, HelpCircle, Mail, Shield, Lock, Phone, MapPin, Instagram } from 'lucide-react';

export default function PolicyPage() {
  const { type } = useParams();
  const [content, setContent] = useState('');
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const policyConfig: any = {
    'shipping': { title: 'Shipping Policy', icon: Truck, field: 'shippingPolicy' },
    'returns': { title: 'Returns & Exchanges', icon: RefreshCw, field: 'returnsPolicy' },
    'size-guide': { title: 'Size Guide', icon: Ruler, field: 'sizeGuide' },
    'faq': { title: 'FAQs', icon: HelpCircle, field: 'faqs' },
    'contact': { title: 'Contact Us', icon: Mail, field: 'address' },
    'privacy': { title: 'Privacy Policy', icon: Shield, field: 'privacyPolicy' },
    'terms': { title: 'Terms of Service', icon: Lock, field: 'termsOfService' }
  };

  const currentPolicy = policyConfig[type || 'shipping'];

  useEffect(() => {
    async function fetchContent() {
      setLoading(true);
      const docSnap = await getDoc(doc(db, 'settings', 'global'));
      if (docSnap.exists()) {
        const data = docSnap.data();
        setSettings(data);
        setContent(data[currentPolicy.field] || '');
      }
      setLoading(false);
    }
    fetchContent();
  }, [type, currentPolicy.field]);

  if (loading) return <div className="p-24 text-center">Loading...</div>;

  const email = settings?.email || 'relentless.ng25@gmail.com';
  const whatsapp = settings?.whatsappNumber ? `+${settings.whatsappNumber}` : '+234 814 710 6292';
  const address = settings?.address || 'Lagos, Nigeria';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
      <Link to="/" className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest mb-12 hover:opacity-70 transition-opacity">
        <ArrowLeft className="w-4 h-4" /> Back to Store
      </Link>

      <div className="flex items-center gap-6 mb-12">
        <div className="w-16 h-16 bg-black text-white rounded-full flex items-center justify-center">
          <currentPolicy.icon className="w-8 h-8" />
        </div>
        <h1 className="text-5xl font-black uppercase italic tracking-tighter">{currentPolicy.title}</h1>
      </div>

      {type === 'contact' ? (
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
                href={`https://wa.me/${(settings?.whatsappNumber || '2348147106292').replace(/\D/g, '')}`}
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
                href="https://instagram.com/relentless.ng" 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-base font-black text-black hover:underline"
              >
                @relentless.ng
              </a>
            </div>
          </div>

          {content && (
            <div className="bg-white border-2 border-black p-8 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
              <div className="prose max-w-none font-medium text-gray-700 whitespace-pre-wrap">
                {content}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white border-2 border-black p-12 shadow-[16px_16px_0px_0px_rgba(0,0,0,1)]">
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

      <div className="mt-16 p-8 bg-brand-accent text-brand-ink border-2 border-black">
        <h3 className="text-xl font-black uppercase italic mb-2">Still have questions?</h3>
        <p className="text-sm font-bold uppercase tracking-tight mb-6">Our team is here to help you stay relentless.</p>
        <a 
          href={`mailto:${email}`} 
          className="inline-block px-8 py-3 bg-black text-white font-black uppercase tracking-widest text-xs hover:bg-gray-800 transition-colors"
        >
          Email Support
        </a>
      </div>
    </div>
  );
}

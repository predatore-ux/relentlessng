import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, getFriendlyFirebaseError } from '../../lib/firebase';
import { Save, MessageSquare, Phone, Instagram, Twitter, Facebook, Mail, MapPin, FileText, HelpCircle, Ruler, Truck, RefreshCw, Shield, Lock, ExternalLink, Eye, EyeOff, Image as ImageIcon, AlertCircle } from 'lucide-react';
import AdminNav from '../../components/AdminNav';

const STANDARD_PRIVACY_POLICY = `PRIVACY POLICY
Last updated: April 16, 2026

At Relentless.ng, we are committed to protecting your privacy. This Privacy Policy explains how we collect, use, and safeguard your information when you visit our website.

1. INFORMATION WE COLLECT
We collect information that you provide directly to us, such as when you create an account, make a purchase, or contact support. This may include your name, email address, shipping address, and payment information.

2. HOW WE USE YOUR INFORMATION
We use the information we collect to:
- Process and fulfill your orders
- Communicate with you about your orders and promotional offers
- Improve our website and customer service
- Protect against fraudulent transactions

3. SHARING YOUR INFORMATION
We do not sell or rent your personal information to third parties. We may share your information with service providers who perform services on our behalf, such as payment processing and shipping.

4. DATA SECURITY
We implement a variety of security measures to maintain the safety of your personal information. However, no method of transmission over the Internet is 100% secure.

5. YOUR RIGHTS
You have the right to access, correct, or delete your personal information. You can manage your account settings or contact us for assistance.`;

const STANDARD_TERMS_OF_SERVICE = `TERMS OF SERVICE
Last updated: April 16, 2026

Welcome to Relentless.ng. By using our website, you agree to comply with and be bound by the following terms and conditions.

1. USE OF THE WEBSITE
You must be at least 18 years old to use this website. You agree to use the website only for lawful purposes and in a way that does not infringe the rights of others.

2. PRODUCTS AND PRICING
We strive to provide accurate product descriptions and pricing. However, we do not warrant that product descriptions or other content are error-free. We reserve the right to correct any errors and to change or update information at any time.

3. ORDERS AND PAYMENT
All orders are subject to acceptance and availability. We reserve the right to refuse or cancel any order for any reason. Payment must be made at the time of purchase.

4. INTELLECTUAL PROPERTY
All content on this website, including text, graphics, logos, and images, is the property of Relentless.ng and is protected by intellectual property laws.

5. LIMITATION OF LIABILITY
Relentless.ng shall not be liable for any direct, indirect, incidental, or consequential damages arising out of your use of the website or the purchase of products.

6. GOVERNING LAW
These terms shall be governed by and construed in accordance with the laws of Nigeria.`;

export default function AdminSettings() {
  const [settings, setSettings] = useState({
    whatsappNumber: '',
    messageTemplate: '',
    email: '',
    address: '',
    instagram: '',
    twitter: '',
    facebook: '',
    showInstagramSection: true,
    instagramGallery: [] as string[],
    shippingPolicy: '',
    returnsPolicy: '',
    sizeGuide: '',
    faqs: '',
    privacyPolicy: '',
    termsOfService: '',
    bankName: '',
    accountNumber: '',
    accountName: '',
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [activeTab, setActiveTab] = useState('general');

  const fetchSettings = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const docRef = doc(db, 'settings', 'global');
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        setSettings(prev => ({ 
          ...prev, 
          ...data,
          showInstagramSection: data.showInstagramSection !== false,
          privacyPolicy: data.privacyPolicy || STANDARD_PRIVACY_POLICY,
          termsOfService: data.termsOfService || STANDARD_TERMS_OF_SERVICE
        }));
      } else {
        setSettings(prev => ({
          ...prev,
          showInstagramSection: true,
          privacyPolicy: STANDARD_PRIVACY_POLICY,
          termsOfService: STANDARD_TERMS_OF_SERVICE
        }));
      }
    } catch (err) {
      console.error('Failed to load settings:', err);
      setLoadError(getFriendlyFirebaseError(err, 'Failed to load store settings.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccess(false);
    setSaveError('');
    try {
      await setDoc(doc(db, 'settings', 'global'), {
        ...settings,
        updatedAt: new Date().toISOString()
      });
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      console.error(err);
      setSaveError(getFriendlyFirebaseError(err, 'Failed to save store settings.'));
    } finally {
      setSaving(false);
    }
  };

  const updateSetting = (key: string, value: any) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  if (loading) return <div className="p-12 text-center font-bold uppercase tracking-widest animate-pulse">Loading settings...</div>;

  if (loadError) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <AdminNav />
        <div className="p-8 bg-red-50 border-2 border-red-600 text-center space-y-4">
          <AlertCircle className="w-8 h-8 text-red-600 mx-auto" />
          <p className="text-sm font-bold text-red-800">{loadError}</p>
          <button
            type="button"
            onClick={fetchSettings}
            className="inline-flex items-center gap-2 px-6 py-3 bg-black text-white text-xs font-black uppercase tracking-widest"
          >
            <RefreshCw className="w-4 h-4" /> Retry Loading Settings
          </button>
        </div>
      </div>
    );
  }

  const tabs = [
    { id: 'general', label: 'General & Contact', icon: Phone },
    { id: 'social', label: 'Social & Gallery', icon: Instagram },
    { id: 'policies', label: 'Policies & Content', icon: FileText },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <AdminNav />

      <div className="mb-12 flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
        <div>
          <h1 className="text-4xl font-black uppercase italic tracking-tighter">Store Settings</h1>
          <p className="text-gray-500 uppercase tracking-widest text-xs mt-2">Global configuration & content management</p>
        </div>
        <div className="flex w-full overflow-x-auto no-scrollbar bg-gray-100 p-1 rounded-sm gap-1 shadow-inner">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-shrink-0 flex-1 justify-center px-4 py-3 text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${
                activeTab === tab.id ? 'bg-black text-white shadow-lg' : 'text-gray-400 hover:text-black'
              }`}
            >
              <tab.icon className="w-3 h-3 flex-shrink-0" />
              <span className="whitespace-nowrap">{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-8">
        <div className="bg-white border-2 border-black p-6 sm:p-10 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] sm:shadow-[12px_12px_0px_0px_rgba(0,0,0,1)]">
          {activeTab === 'general' && (
            <div className="space-y-8">
              <div className="grid md:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <label className="flex items-center gap-2 text-xs font-black uppercase tracking-widest">
                    <Phone className="w-4 h-4" /> WhatsApp Number
                  </label>
                  <input
                    type="text"
                    value={settings.whatsappNumber}
                    onChange={(e) => updateSetting('whatsappNumber', e.target.value)}
                    placeholder="2348147106292"
                    className="w-full p-4 border-2 border-black font-bold focus:outline-none focus:bg-gray-50"
                  />
                </div>
                <div className="space-y-4">
                  <label className="flex items-center gap-2 text-xs font-black uppercase tracking-widest">
                    <Mail className="w-4 h-4" /> Support Email
                  </label>
                  <input
                    type="email"
                    value={settings.email}
                    onChange={(e) => updateSetting('email', e.target.value)}
                    placeholder="relentless.ng25@gmail.com"
                    className="w-full p-4 border-2 border-black font-bold focus:outline-none focus:bg-gray-50"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <label className="flex items-center gap-2 text-xs font-black uppercase tracking-widest">
                  <MapPin className="w-4 h-4" /> Store Address
                </label>
                <input
                  type="text"
                  value={settings.address}
                  onChange={(e) => updateSetting('address', e.target.value)}
                  placeholder="Lagos, Nigeria"
                  className="w-full p-4 border-2 border-black font-bold focus:outline-none focus:bg-gray-50"
                />
              </div>

              <div className="space-y-4">
                <label className="flex items-center gap-2 text-xs font-black uppercase tracking-widest">
                  <MessageSquare className="w-4 h-4" /> WhatsApp Message Template
                </label>
                <textarea
                  value={settings.messageTemplate}
                  onChange={(e) => updateSetting('messageTemplate', e.target.value)}
                  className="w-full p-4 border-2 border-black font-bold focus:outline-none focus:bg-gray-50 h-32"
                />
              </div>

              <div className="pt-8 border-t-2 border-dashed border-gray-200">
                <h3 className="text-sm font-black uppercase tracking-widest mb-6 flex items-center gap-2">
                  <Save className="w-4 h-4" /> Business Bank Details (For Invoices)
                </h3>
                <div className="grid md:grid-cols-3 gap-8">
                  <div className="space-y-4">
                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-500">Bank Name</label>
                    <input
                      type="text"
                      value={settings.bankName}
                      onChange={(e) => updateSetting('bankName', e.target.value)}
                      placeholder="e.g. Zenith Bank"
                      className="w-full p-4 border-2 border-black font-bold focus:outline-none focus:bg-gray-50 text-sm"
                    />
                  </div>
                  <div className="space-y-4">
                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-500">Account Number</label>
                    <input
                      type="text"
                      value={settings.accountNumber}
                      onChange={(e) => updateSetting('accountNumber', e.target.value)}
                      placeholder="e.g. 1234567890"
                      className="w-full p-4 border-2 border-black font-bold focus:outline-none focus:bg-gray-50 text-sm"
                    />
                  </div>
                  <div className="space-y-4">
                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-500">Account Name</label>
                    <input
                      type="text"
                      value={settings.accountName}
                      onChange={(e) => updateSetting('accountName', e.target.value)}
                      placeholder="e.g. Relentless Apparel"
                      className="w-full p-4 border-2 border-black font-bold focus:outline-none focus:bg-gray-50 text-sm"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'social' && (
            <div className="space-y-8">
              {/* Homepage Instagram Section Visibility Controller */}
              <div className="p-6 border-2 border-black bg-gray-50 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Instagram className="w-5 h-5 text-black" />
                      <h3 className="text-sm font-black uppercase tracking-widest text-black">
                        Homepage "Make a Statement" Section
                      </h3>
                      <span className={`text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 border ${
                        settings.showInstagramSection 
                          ? 'bg-green-100 text-green-800 border-green-300' 
                          : 'bg-red-100 text-red-800 border-red-300'
                      }`}>
                        {settings.showInstagramSection ? 'Visible on Homepage' : 'Completely Removed'}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 leading-relaxed max-w-xl">
                      Control whether the Instagram community lookbook appears under "MAKE A STATEMENT" on your home page. 
                      Turn OFF to completely remove it, or turn ON to show real pictures uploaded for @relentless.ng.
                    </p>
                  </div>

                  <label className="flex items-center gap-3 cursor-pointer select-none bg-white px-4 py-2.5 border-2 border-black shrink-0 hover:bg-gray-100 transition-colors">
                    <input
                      type="checkbox"
                      checked={settings.showInstagramSection}
                      onChange={(e) => updateSetting('showInstagramSection', e.target.checked)}
                      className="w-5 h-5 accent-black cursor-pointer"
                    />
                    <span className="text-xs font-black uppercase tracking-wider">
                      {settings.showInstagramSection ? (
                        <span className="flex items-center gap-1.5 text-black"><Eye className="w-4 h-4" /> Enabled</span>
                      ) : (
                        <span className="flex items-center gap-1.5 text-red-600"><EyeOff className="w-4 h-4" /> Disabled</span>
                      )}
                    </span>
                  </label>
                </div>

                <div className="pt-4 border-t border-gray-200 flex flex-wrap items-center justify-between gap-4">
                  <p className="text-[11px] text-gray-500 font-bold uppercase tracking-wider">
                    Need to upload or manage the actual pictures displayed?
                  </p>
                  <Link
                    to="/admin/gallery"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-black text-white text-xs font-black uppercase tracking-widest hover:bg-brand-accent hover:text-black transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,0.2)]"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    Open Community Gallery & Lookbook
                  </Link>
                </div>
              </div>

              <div className="grid md:grid-cols-3 gap-8">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-xs font-black uppercase tracking-widest">
                      <Instagram className="w-4 h-4" /> Instagram Handle
                    </label>
                    {settings.instagram && (
                      <a
                        href={`https://instagram.com/${settings.instagram.replace('@', '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] text-gray-500 hover:text-black underline flex items-center gap-1 font-bold"
                      >
                        View <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    )}
                  </div>
                  <input
                    type="text"
                    value={settings.instagram}
                    onChange={(e) => updateSetting('instagram', e.target.value)}
                    placeholder="@relentless.ng"
                    className="w-full p-4 border-2 border-black font-bold focus:outline-none focus:bg-gray-50"
                  />
                </div>
                <div className="space-y-4">
                  <label className="flex items-center gap-2 text-xs font-black uppercase tracking-widest">
                    <Twitter className="w-4 h-4" /> Twitter Handle
                  </label>
                  <input
                    type="text"
                    value={settings.twitter}
                    onChange={(e) => updateSetting('twitter', e.target.value)}
                    placeholder="@relentless_ng"
                    className="w-full p-4 border-2 border-black font-bold focus:outline-none focus:bg-gray-50"
                  />
                </div>
                <div className="space-y-4">
                  <label className="flex items-center gap-2 text-xs font-black uppercase tracking-widest">
                    <Facebook className="w-4 h-4" /> Facebook Page
                  </label>
                  <input
                    type="text"
                    value={settings.facebook}
                    onChange={(e) => updateSetting('facebook', e.target.value)}
                    placeholder="relentless.ng"
                    className="w-full p-4 border-2 border-black font-bold focus:outline-none focus:bg-gray-50"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <label className="flex items-center gap-2 text-xs font-black uppercase tracking-widest">
                  <Instagram className="w-4 h-4" /> Direct Instagram Photo URLs (Optional Fallback)
                </label>
                <textarea
                  value={settings.instagramGallery.join('\n')}
                  onChange={(e) => updateSetting('instagramGallery', e.target.value.split('\n').filter(url => url.trim()))}
                  placeholder="Paste direct Instagram CDN or photo URLs (one per line)..."
                  className="w-full p-4 border-2 border-black font-bold focus:outline-none focus:bg-gray-50 h-36 font-mono text-xs"
                />
                <p className="text-[10px] text-gray-400 uppercase tracking-widest">
                  Direct image URLs entered here will also be displayed in the lookbook if no photos are uploaded to the Community Gallery.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'policies' && (
            <div className="space-y-8">
              <div className="grid md:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <label className="flex items-center gap-2 text-xs font-black uppercase tracking-widest">
                    <Truck className="w-4 h-4" /> Shipping Policy
                  </label>
                  <textarea
                    value={settings.shippingPolicy}
                    onChange={(e) => updateSetting('shippingPolicy', e.target.value)}
                    className="w-full p-4 border-2 border-black font-bold focus:outline-none focus:bg-gray-50 h-48 text-sm"
                  />
                </div>
                <div className="space-y-4">
                  <label className="flex items-center gap-2 text-xs font-black uppercase tracking-widest">
                    <RefreshCw className="w-4 h-4" /> Returns & Exchanges
                  </label>
                  <textarea
                    value={settings.returnsPolicy}
                    onChange={(e) => updateSetting('returnsPolicy', e.target.value)}
                    className="w-full p-4 border-2 border-black font-bold focus:outline-none focus:bg-gray-50 h-48 text-sm"
                  />
                </div>
              </div>
              <div className="grid md:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <label className="flex items-center gap-2 text-xs font-black uppercase tracking-widest">
                    <Ruler className="w-4 h-4" /> Size Guide
                  </label>
                  <textarea
                    value={settings.sizeGuide}
                    onChange={(e) => updateSetting('sizeGuide', e.target.value)}
                    className="w-full p-4 border-2 border-black font-bold focus:outline-none focus:bg-gray-50 h-48 text-sm"
                  />
                </div>
                <div className="space-y-4">
                  <label className="flex items-center gap-2 text-xs font-black uppercase tracking-widest">
                    <HelpCircle className="w-4 h-4" /> FAQs
                  </label>
                  <textarea
                    value={settings.faqs}
                    onChange={(e) => updateSetting('faqs', e.target.value)}
                    className="w-full p-4 border-2 border-black font-bold focus:outline-none focus:bg-gray-50 h-48 text-sm"
                  />
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <label className="flex items-center gap-2 text-xs font-black uppercase tracking-widest">
                    <Shield className="w-4 h-4" /> Privacy Policy
                  </label>
                  <textarea
                    value={settings.privacyPolicy}
                    onChange={(e) => updateSetting('privacyPolicy', e.target.value)}
                    className="w-full p-4 border-2 border-black font-bold focus:outline-none focus:bg-gray-50 h-64 text-sm"
                    placeholder="Standard Privacy Policy text..."
                  />
                </div>
                <div className="space-y-4">
                  <label className="flex items-center gap-2 text-xs font-black uppercase tracking-widest">
                    <Lock className="w-4 h-4" /> Terms of Service
                  </label>
                  <textarea
                    value={settings.termsOfService}
                    onChange={(e) => updateSetting('termsOfService', e.target.value)}
                    className="w-full p-4 border-2 border-black font-bold focus:outline-none focus:bg-gray-50 h-64 text-sm"
                    placeholder="Standard Terms of Service text..."
                  />
                </div>
              </div>
            </div>
          )}

          <div className="mt-12 pt-8 border-t-2 border-black space-y-4">
            {saveError && (
              <div className="p-4 bg-red-50 border-2 border-red-600 text-red-700 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{saveError}</span>
              </div>
            )}
            <button
              type="submit"
              disabled={saving}
              className={`w-full py-5 flex items-center justify-center gap-3 font-black uppercase tracking-widest transition-all ${
                success ? 'bg-green-600 text-white' : 'bg-black text-white hover:bg-gray-800'
              }`}
            >
              {saving ? (
                <div className="w-5 h-5 border-2 border-t-transparent border-white rounded-full animate-spin"></div>
              ) : success ? (
                'All Settings Saved Successfully!'
              ) : (
                <>
                  <Save className="w-5 h-5" /> Save All Changes
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

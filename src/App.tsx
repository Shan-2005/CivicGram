import React, { useState, useEffect } from 'react';
import {
  Home,
  Map as MapIcon,
  PlusSquare,
  Bell,
  User,
  LayoutDashboard,
  Search,
  MessageCircle,
  Share2,
  ArrowBigUp,
  CheckCircle2,
  AlertCircle,
  Clock,
  MapPin,
  Camera,
  X,
  ChevronRight,
  Filter,
  Navigation,
  Droplets,
  Trash2,
  Shield,
  Zap,
  Trees,
  Info,
  Car as Road,
  LogOut,
  Download,
  UserCheck,
  UserX,
  Building2,
  ClipboardList,
  Plus,
  Pencil,
  ChevronLeft,
  WifiOff,
  AlertTriangle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Issue, ViewType, Comment, AdminUser, Municipality, AdminViewTab } from './types';
import { cn, formatTimeAgo, calculateDistance, formatDistance } from './utils';
import { analyzeIssueImage, verifyImageAgainstDescription } from './services/aiService';
import { client, databases, storage, account, DATABASE_ID, COLLECTION_ID, COMMENTS_COLLECTION_ID, ADMINS_COLLECTION_ID, MUNICIPALITIES_COLLECTION_ID, BUCKET_ID, ID, Query } from './lib/appwrite';
import MapComponent from './components/MapComponent';
import imageCompression from 'browser-image-compression';

// --- Admin Constants & Helpers ---
const SUPER_ADMIN_EMAIL = 'areojoeshan2005@gmail.com';

const fetchAdmins = async (): Promise<AdminUser[]> => {
  try {
    const response = await databases.listDocuments(DATABASE_ID, ADMINS_COLLECTION_ID);
    return response.documents.map(d => ({
      id: d.$id, email: d.email, name: d.name, status: d.status,
      approved_at: d.approved_at, requested_at: d.requested_at
    }));
  } catch (e) { console.error('Error fetching admins', e); return []; }
};

const fetchMunicipalities = async (): Promise<Municipality[]> => {
  try {
    const response = await databases.listDocuments(DATABASE_ID, MUNICIPALITIES_COLLECTION_ID);
    return response.documents.map(d => ({
      id: d.$id, name: d.name, area: d.area, contact: d.contact
    }));
  } catch (e) { console.error('Error fetching municipalities', e); return []; }
};

const checkAdminStatus = async (email: string): Promise<'super' | 'approved' | 'pending' | 'none'> => {
  if (email === SUPER_ADMIN_EMAIL) return 'super';
  try {
    // Fetch all admins and filter client-side to avoid needing an Appwrite Index on the 'email' attribute
    const response = await databases.listDocuments(DATABASE_ID, ADMINS_COLLECTION_ID);
    const foundAdmin = response.documents.find(doc => doc.email === email);
    if (foundAdmin) return foundAdmin.status as any;
  } catch (e) {
    console.error('Error checking admin status', e);
  }
  return 'none';
};

// --- Components ---

const Navbar = ({ activeView, setView }: { activeView: ViewType, setView: (v: ViewType) => void }) => {
  const navItems = [
    { id: 'FEED', icon: Home, label: 'Home' },
    { id: 'MAP', icon: MapIcon, label: 'Map' },
    { id: 'CREATE', icon: PlusSquare, label: 'Post' },
    { id: 'PROFILE', icon: User, label: 'Profile' },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 px-6 py-3 flex justify-between items-center z-50 md:top-0 md:bottom-auto md:flex-col md:w-20 md:h-full md:border-r md:border-t-0">
      <div className="hidden md:flex mb-8 mt-4">
        <div className="w-10 h-10 bg-gradient-to-br from-teal-400 to-teal-600 rounded-xl flex items-center justify-center text-white font-bold text-xl">C</div>
      </div>
      {navItems.map((item) => (
        <button
          key={item.id}
          onClick={() => setView(item.id as ViewType)}
          className={cn(
            "flex flex-col items-center gap-1 transition-colors",
            activeView === item.id ? "text-teal-600" : "text-gray-400 hover:text-gray-600"
          )}
        >
          <item.icon size={26} strokeWidth={activeView === item.id ? 2.5 : 2} />
          <span className="text-[10px] font-medium md:hidden">{item.label}</span>
        </button>
      ))}
    </nav>
  );
};

const StatusBadge = ({ status }: { status: Issue['status'] }) => {
  const configs = {
    REPORTED: { color: 'bg-yellow-400', label: 'Reported' },
    VERIFIED: { color: 'bg-blue-500', label: 'Verified' },
    IN_PROGRESS: { color: 'bg-orange-500', label: 'In Progress' },
    RESOLVED: { color: 'bg-green-500', label: 'Resolved' },
  };
  const config = configs[status];
  return (
    <div className={cn("px-2 py-1 rounded-full text-[10px] font-bold text-white uppercase tracking-wider shadow-sm", config.color)}>
      {config.label}
    </div>
  );
};

const PriorityBadge = ({ priority }: { priority: Issue['priority'] }) => {
  const colors = {
    CRITICAL: 'text-red-500',
    HIGH: 'text-orange-500',
    MEDIUM: 'text-yellow-600',
    LOW: 'text-green-600',
  };
  return (
    <span className={cn("text-[10px] font-bold uppercase", colors[priority])}>
      {priority}
    </span>
  );
};

const GoogleIcon = () => (
  <svg className="w-5 h-5" viewBox="0 0 24 24">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
  </svg>
);

const LoginView = ({ onLogin, onAdminLogin }: { onLogin: () => void, onAdminLogin: () => void }) => {
  const handleGoogleLogin = (mode: 'citizen' | 'admin') => {
    // Store login mode so we check it after OAuth redirect
    localStorage.setItem('civicgram_login_mode', mode);
    account.createOAuth2Session(
      'google' as any,
      window.location.protocol + '//' + window.location.host,
      window.location.protocol + '//' + window.location.host + '?error=login_failed'
    );
  };

  return (
    <div className="min-h-screen relative overflow-hidden flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-[#f8fafc]" />
      <div className="fixed top-[-10%] right-[-10%] w-[500px] h-[500px] bg-teal-100 rounded-full blur-[100px] opacity-40 animate-pulse" />
      <div className="fixed bottom-[-10%] left-[-10%] w-[600px] h-[600px] bg-blue-100 rounded-full blur-[120px] opacity-40" />

      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="relative z-10 w-full max-w-md"
      >
        <div className="bg-white/70 backdrop-blur-2xl border border-white/50 p-8 rounded-[40px] shadow-2xl">
          <div className="text-center mb-8">
            <motion.div
              initial={{ y: -20 }}
              animate={{ y: 0 }}
              className="w-20 h-20 bg-teal-600 rounded-[24px] flex items-center justify-center mx-auto mb-4 shadow-lg shadow-teal-200"
            >
              <CheckCircle2 size={40} className="text-white" />
            </motion.div>
            <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight mb-2">CivicGram</h1>
            <p className="text-gray-500 font-medium tracking-wide">Better Cities, Built Together.</p>
          </div>

          <div className="space-y-3">
            <button
              onClick={() => handleGoogleLogin('citizen')}
              className="w-full h-14 bg-white border border-gray-100 rounded-2xl flex items-center justify-center gap-3 shadow-sm hover:shadow-md hover:border-gray-200 transition-all active:scale-[0.98]"
            >
              <GoogleIcon />
              <span className="text-gray-700 font-bold">Continue as Citizen</span>
            </button>

            <button
              onClick={() => handleGoogleLogin('admin')}
              className="w-full h-14 bg-gray-900 text-white rounded-2xl flex items-center justify-center gap-3 shadow-sm hover:bg-gray-800 transition-all active:scale-[0.98]"
            >
              <Shield size={20} />
              <span className="font-bold">Continue as Admin</span>
            </button>

            <button className="w-full text-center text-sm font-semibold text-gray-400 hover:text-gray-600 transition-colors">
              Learn how we protect your data
            </button>
          </div>
        </div>

        <p className="text-center mt-8 text-sm font-medium text-gray-500">
          Join thousands of citizens improving their neighborhoods.
        </p>
      </motion.div>
    </div>
  );
};

const IssueCard = ({ issue, onUpvote, onDelete, onProfileClick, onCommentClick, userLocation }: { key?: React.Key, issue: Issue, onUpvote: (id: string | number) => void, onDelete?: (id: string | number) => void, onProfileClick?: (username: string) => void, onCommentClick?: (id: string | number) => void, userLocation?: { lat: number, lng: number } | null }) => {
  const handleShare = async () => {
    const url = `${window.location.origin}/?issue=${issue.id}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `CivicGram Issue: ${issue.title}`,
          text: issue.description,
          url: url,
        });
      } catch (err) {
        console.error("Error sharing:", err);
      }
    } else {
      navigator.clipboard.writeText(url);
      alert("Link copied to clipboard!");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      className="bg-white border-b border-gray-100 md:border md:rounded-2xl md:mb-6 overflow-hidden max-w-xl mx-auto w-full"
    >
      {/* Header */}
      <div className="p-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onProfileClick?.(issue.user_id)}
            className="w-8 h-8 rounded-full bg-gradient-to-tr from-teal-100 to-teal-200 flex items-center justify-center text-teal-700 font-bold text-xs hover:ring-2 hover:ring-teal-500 transition-all"
          >
            {issue.user_id.substring(0, 2).toUpperCase()}
          </button>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <button
                onClick={() => onProfileClick?.(issue.user_id)}
                className="font-semibold text-sm hover:text-teal-600 transition-colors"
              >
                @{issue.user_id}
              </button>
              <StatusBadge status={issue.status} />
            </div>
            <div className="flex items-center text-gray-400 text-[10px] gap-1">
              <MapPin size={10} />
              <span>{issue.category} • {formatTimeAgo(issue.created_at)}</span>
              {userLocation && (
                <span className="text-teal-600 font-bold ml-1">
                  • {formatDistance(calculateDistance(userLocation.lat, userLocation.lng, issue.latitude, issue.longitude))}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {onDelete && (
            <button onClick={() => onDelete(issue.id)} className="text-gray-400 hover:text-red-500 transition-colors">
              <X size={20} />
            </button>
          )}
        </div>
      </div>

      {/* Image */}
      <div className="relative aspect-square bg-gray-100">
        <img
          src={issue.image_url}
          alt={issue.title}
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
        {issue.is_verified && (
          <div className="absolute top-3 right-3 bg-white/90 backdrop-blur px-2 py-1 rounded-lg flex items-center gap-1 shadow-sm">
            <CheckCircle2 size={14} className="text-blue-500" />
            <span className="text-[10px] font-bold text-blue-500">VERIFIED IMAGE</span>
          </div>
        )}
        <div className="absolute bottom-3 left-3 flex gap-2">
          <div className="bg-black/50 backdrop-blur text-white px-2 py-1 rounded text-[10px] font-medium">
            Trust: {(issue.trust_score * 100).toFixed(0)}%
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="p-3">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-4">
            <button
              onClick={() => onUpvote(issue.id)}
              className="flex items-center gap-1 text-gray-700 hover:text-teal-600 transition-colors"
            >
              <ArrowBigUp size={28} />
              <span className="font-bold text-sm">{issue.upvotes}</span>
            </button>
            <button onClick={() => onCommentClick?.(issue.id)} className="text-gray-700 hover:text-teal-600 transition-colors">
              <MessageCircle size={24} />
            </button>
            <button onClick={handleShare} className="text-gray-700 hover:text-teal-600 transition-colors">
              <Share2 size={24} />
            </button>
          </div>
          <PriorityBadge priority={issue.priority} />
        </div>

        {/* Caption */}
        <div className="text-sm">
          <span className="font-bold mr-2">@{issue.user_id}</span>
          <span className="text-gray-800 font-medium">{issue.title}</span>
          <p className="text-gray-600 mt-1 text-xs line-clamp-2">{issue.description}</p>
        </div>

        {issue.comment_count >= 0 && (
          <button onClick={() => onCommentClick?.(issue.id)} className="text-gray-400 text-xs mt-2 hover:text-gray-600 transition-colors">
            View all {issue.comment_count} comments
          </button>
        )}
      </div>
    </motion.div>
  );
};

const FeedView = ({ issues, onUpvote, user, onProfileClick, onCommentClick, userLocation }: { key?: React.Key, issues: Issue[], onUpvote: (id: string | number) => void, user: any, onProfileClick: (username: string) => void, onCommentClick?: (id: string | number) => void, userLocation: { lat: number, lng: number } | null }) => {
  const [activeCategory, setActiveCategory] = useState<string>('All');

  const filteredIssues = activeCategory === 'All'
    ? issues
    : issues.filter(i => i.category.toLowerCase() === activeCategory.toLowerCase());

  // Sort by distance if user location is available
  if (userLocation) {
    filteredIssues.sort((a, b) => {
      const distA = calculateDistance(userLocation.lat, userLocation.lng, a.latitude, a.longitude);
      const distB = calculateDistance(userLocation.lat, userLocation.lng, b.latitude, b.longitude);
      return distA - distB;
    });
  }

  return (
    <div className="pb-20 pt-4 md:pt-24 md:pl-24">
      {/* Search Header for Desktop */}
      <div className="hidden md:flex max-w-xl mx-auto mb-8 px-4 items-center gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
          <input
            type="text"
            placeholder="Search reports or areas..."
            className="w-full bg-gray-50 border-none rounded-2xl py-4 pl-12 pr-4 focus:ring-2 focus:ring-teal-500 shadow-sm"
          />
        </div>
      </div>

      {/* Stories-like Categories */}
      <div className="flex gap-4 overflow-x-auto px-4 mb-6 no-scrollbar">
        {([
          { name: 'All', icon: <Navigation size={24} /> },
          { name: 'Roads', icon: <Road size={24} /> },
          { name: 'Garbage', icon: <Trash2 size={24} /> },
          { name: 'Water', icon: <Droplets size={24} /> },
          { name: 'Safety', icon: <Shield size={24} /> },
          { name: 'Power', icon: <Zap size={24} /> },
          { name: 'Parks', icon: <Trees size={24} /> },
        ] as const).map((cat) => (
          <button
            key={cat.name}
            onClick={() => setActiveCategory(cat.name)}
            className="flex flex-col items-center gap-1 flex-shrink-0 group"
          >
            <div className={cn(
              "w-16 h-16 rounded-full p-[2px] transition-all",
              activeCategory === cat.name ? "bg-gradient-to-tr from-yellow-400 via-red-500 to-purple-600 scale-110" : "bg-gray-200"
            )}>
              <div className="w-full h-full rounded-full bg-white p-[2px]">
                <div className={cn(
                  "w-full h-full rounded-full flex items-center justify-center transition-colors",
                  activeCategory === cat.name ? "bg-teal-50 text-teal-600" : "bg-gray-100 text-gray-400 group-hover:text-teal-600"
                )}>
                  {cat.icon}
                </div>
              </div>
            </div>
            <span className={cn("text-[10px] font-medium", activeCategory === cat.name ? "text-teal-600 font-bold" : "text-gray-500")}>{cat.name}</span>
          </button>
        ))}
      </div>

      <div className="space-y-0 md:space-y-6">
        {filteredIssues.length > 0 ? (
          filteredIssues.map(issue => (
            <IssueCard key={issue.id} issue={issue} onUpvote={onUpvote} onProfileClick={onProfileClick} onCommentClick={onCommentClick} userLocation={userLocation} />
          ))
        ) : (
          <div className="text-center py-20 text-gray-400">No reports found for this category.</div>
        )}
      </div>
    </div>
  );
};

const CreateView = ({ onIssueCreated, user, initialLocation }: { key?: React.Key, onIssueCreated: (issue: any, file?: File | null) => void, user: any, initialLocation: { lat: number, lng: number } | null }) => {
  const [step, setStep] = useState(1);
  const [image, setImage] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [analysis, setAnalysis] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [coordinates, setCoordinates] = useState<{ lat: number, lng: number } | null>(initialLocation);
  const [selectedCategory, setSelectedCategory] = useState<string>('Other');
  const [verificationError, setVerificationError] = useState<string | null>(null);

  const categories = [
    { id: 'Roads', icon: <Road size={14} />, color: 'bg-amber-100 text-amber-600' },
    { id: 'Garbage', icon: <Trash2 size={14} />, color: 'bg-green-100 text-green-600' },
    { id: 'Water', icon: <Droplets size={14} />, color: 'bg-blue-100 text-blue-600' },
    { id: 'Safety', icon: <Shield size={14} />, color: 'bg-red-100 text-red-600' },
    { id: 'Power', icon: <Zap size={14} />, color: 'bg-yellow-100 text-yellow-600' },
    { id: 'Parks', icon: <Trees size={14} />, color: 'bg-emerald-100 text-emerald-600' },
    { id: 'Other', icon: <Info size={14} />, color: 'bg-gray-100 text-gray-600' }
  ];

  const handleLocateMe = () => {
    if (navigator.geolocation) {
      setLoading(true);
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setCoordinates({
            lat: position.coords.latitude,
            lng: position.coords.longitude
          });
          setLoading(false);
        },
        () => {
          alert("Could not get your location. Please check your browser permissions.");
          setLoading(false);
        }
      );
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImage(reader.result as string);
        setStep(3);
      };
      reader.readAsDataURL(selectedFile);
    }
  };

  const runAIAnalysis = async () => {
    if (!image) return;
    setLoading(true);
    setVerificationError(null);
    try {
      const result = await verifyImageAgainstDescription(image, caption, location, selectedCategory);
      if (!result.isValid) {
        setVerificationError(`Images don't match: ${result.reason} (Similarity: ${result.similarity_score}%)`);
        setLoading(false);
        return;
      }
      setAnalysis(result);
      setStep(4);
    } catch (error) {
      console.error(error);
      alert("AI analysis failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!analysis || !image) return;
    setLoading(true);
    try {
      const newIssue = {
        title: analysis.title,
        description: caption,
        category: analysis.category,
        image_url: image,
        latitude: coordinates?.lat || 37.7749 + (Math.random() - 0.5) * 0.1,
        longitude: coordinates?.lng || -122.4194 + (Math.random() - 0.5) * 0.1,
        priority: analysis.priority.toUpperCase() as "CRITICAL" | "HIGH" | "MEDIUM" | "LOW",
        trust_score: analysis.trust_score,
        is_verified: analysis.isValid,
        user_id: user?.name || 'citizen_joe',
        status: 'REPORTED' as const,
        upvotes: 0,
        comment_count: 0,
        created_at: new Date().toISOString()
      };

      onIssueCreated(newIssue, file);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white pb-20 pt-4 md:pt-24 md:pl-24">
      <div className="max-w-xl mx-auto px-4">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-xl font-bold">New Issue Report</h2>
          <span className="text-sm text-gray-400">Step {step} of 4</span>
        </div>

        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Description</label>
                  <textarea
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    className="w-full bg-gray-50 border-none rounded-2xl p-4 text-sm focus:ring-2 focus:ring-teal-500 h-24 resize-none"
                    placeholder="Describe the issue you're seeing..."
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 block">Category</label>
                  <div className="flex flex-wrap gap-2">
                    {categories.map((cat) => (
                      <button
                        key={cat.id}
                        onClick={() => setSelectedCategory(cat.id)}
                        className={cn(
                          "px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all border",
                          selectedCategory === cat.id
                            ? "bg-teal-600 text-white border-teal-600 shadow-md scale-105"
                            : "bg-gray-50 text-gray-400 border-transparent hover:border-gray-200"
                        )}
                      >
                        {cat.icon}
                        {cat.id}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Location Hint</label>
                    <button
                      onClick={handleLocateMe}
                      className="text-xs font-bold text-teal-600 flex items-center gap-1 hover:text-teal-700"
                    >
                      <Navigation size={12} />
                      Use My Location
                    </button>
                  </div>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full bg-gray-50 border-none rounded-2xl p-4 text-sm focus:ring-2 focus:ring-teal-500 mb-4"
                    placeholder="e.g. 5th Ave and Market St"
                  />
                  <div className="h-64 mb-4">
                    <MapComponent
                      issues={[]}
                      onMapClick={(latlng) => setCoordinates(latlng)}
                      center={coordinates || { lat: 37.7749, lng: -122.4194 }}
                      selectedLocation={coordinates}
                      userLocation={initialLocation}
                      zoom={15}
                    />
                  </div>
                  <p className="text-[10px] text-gray-400 font-medium">Tip: Click the map to pin the exact location.</p>
                </div>
              </div>
              <button
                onClick={() => setStep(2)}
                disabled={!caption || !location || !coordinates}
                className="w-full bg-teal-600 text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2 disabled:opacity-50"
              >
                Next: Take Photo
                <ChevronRight size={20} />
              </button>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex flex-col items-center justify-center py-20 border-2 border-dashed border-gray-200 rounded-3xl gap-4"
            >
              <div className="w-20 h-20 bg-teal-50 rounded-full flex items-center justify-center text-teal-600">
                <Camera size={40} />
              </div>
              <div className="text-center px-4">
                <p className="font-bold text-lg">Capture the Issue</p>
                <p className="text-gray-400 text-sm">Now, take a clear photo of the problem you just described.</p>
              </div>
              <label className="bg-teal-600 text-white px-8 py-3 rounded-xl font-bold cursor-pointer hover:bg-teal-700 transition-colors">
                Open Camera
                <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handleImageUpload} />
              </label>
              <label className="text-teal-600 font-bold cursor-pointer">
                Upload from Gallery
                <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
              </label>
            </motion.div>
          )}

          {step === 3 && image && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <div className="aspect-square rounded-3xl overflow-hidden bg-gray-100 shadow-inner">
                <img src={image} alt="Preview" className="w-full h-full object-cover" />
              </div>
              {verificationError && (
                <div className="bg-red-50 p-4 rounded-2xl flex items-start gap-3 border border-red-100">
                  <AlertCircle className="text-red-600 mt-1" size={20} />
                  <div>
                    <p className="font-bold text-red-900 text-sm">Verification Failed</p>
                    <p className="text-red-700 text-xs">{verificationError}</p>
                  </div>
                </div>
              )}
              <div className="bg-teal-50 p-4 rounded-2xl flex items-start gap-3">
                <AlertCircle className="text-teal-600 mt-1" size={20} />
                <div>
                  <p className="font-bold text-teal-900 text-sm">AI-Powered Check</p>
                  <p className="text-teal-700 text-xs">Our AI will now verify that the photo matches your description: "{caption}" at "{location}".</p>
                </div>
              </div>
              <div className="flex gap-4">
                <button
                  onClick={() => setStep(2)}
                  className="w-1/3 bg-gray-100 text-gray-700 py-4 rounded-2xl font-bold"
                >
                  Retake
                </button>
                <button
                  onClick={runAIAnalysis}
                  disabled={loading}
                  className="flex-1 bg-teal-600 text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {loading ? "Verifying..." : "Verify Photo"}
                  {!loading && <ChevronRight size={20} />}
                </button>
              </div>
            </motion.div>
          )}

          {step === 4 && analysis && (
            <motion.div
              key="step4"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-6"
            >
              <div className="flex gap-4 items-center p-4 bg-gray-50 rounded-2xl">
                <div className="w-16 h-16 rounded-xl overflow-hidden">
                  <img src={image!} alt="Thumb" className="w-full h-full object-cover" />
                </div>
                <div>
                  <p className="font-bold text-sm">{analysis.title}</p>
                  <div className="flex gap-2 mt-1">
                    <span className="bg-white px-2 py-0.5 rounded text-[10px] font-bold border border-gray-200">{analysis.category}</span>
                    <span className="bg-green-50 px-2 py-0.5 rounded text-[10px] font-bold border border-green-200 text-green-600">
                      Verified Match
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-teal-50 p-4 rounded-2xl border border-teal-100">
                <div className="flex justify-between items-center mb-2">
                  <p className="text-[10px] font-bold text-teal-600 uppercase tracking-wider">Verified Match</p>
                  <span className="text-xs font-black text-teal-700">{analysis.similarity_score}% Confidence</span>
                </div>
                <p className="text-sm text-teal-900 font-medium italic">"{analysis.description}"</p>
              </div>

              {analysis.visual_evidence && (
                <div className="bg-gray-50 p-4 rounded-2xl">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Visual Evidence Identified</p>
                  <p className="text-xs text-gray-600 leading-relaxed">{analysis.visual_evidence}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-gray-50 p-4 rounded-2xl">
                  <p className="text-[10px] font-bold text-gray-400 uppercase">Priority</p>
                  <p className="font-bold text-teal-600">{analysis.priority}</p>
                </div>
                <div className="bg-gray-50 p-4 rounded-2xl">
                  <p className="text-[10px] font-bold text-gray-400 uppercase">AI Trust</p>
                  <p className="font-bold text-teal-600">{(analysis.trust_score * 100).toFixed(0)}%</p>
                </div>
              </div>

              <button
                onClick={handleSubmit}
                disabled={loading}
                className="w-full bg-teal-600 text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2 disabled:opacity-50 shadow-lg shadow-teal-200"
              >
                {loading ? "Posting..." : "Confirm & Post"}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

const HeatMapView = ({ issues, onProfileClick, userLocation }: { key?: React.Key, issues: Issue[], onProfileClick: (username: string) => void, userLocation: { lat: number, lng: number } | null }) => {
  const [selectedIssue, setSelectedIssue] = useState<Issue | null>(null);
  const [showHeatMap, setShowHeatMap] = useState(false);

  return (
    <div className="h-screen w-full bg-gray-50 relative overflow-hidden md:pl-24">
      <div className="absolute top-20 left-6 md:left-30 z-[1000] flex gap-2">
        <div className="bg-white/90 backdrop-blur-xl p-1 rounded-2xl shadow-xl border border-white flex">
          <button
            onClick={() => setShowHeatMap(false)}
            className={cn(
              "px-4 py-2 rounded-xl text-xs font-bold transition-all",
              !showHeatMap ? "bg-teal-600 text-white shadow-lg" : "text-gray-400 hover:bg-gray-100"
            )}
          >
            Markers
          </button>
          <button
            onClick={() => setShowHeatMap(true)}
            className={cn(
              "px-4 py-2 rounded-xl text-xs font-bold transition-all",
              showHeatMap ? "bg-teal-600 text-white shadow-lg" : "text-gray-400 hover:bg-gray-100"
            )}
          >
            Heat Map
          </button>
        </div>
      </div>

      <MapComponent
        issues={issues}
        onMarkerClick={(issue) => setSelectedIssue(issue)}
        center={userLocation || { lat: 37.7749, lng: -122.4194 }}
        userLocation={userLocation}
        showHeatMap={showHeatMap}
        zoom={13}
      />

      {/* Issue Detail Overlay */}
      <AnimatePresence>
        {selectedIssue && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="absolute bottom-24 left-6 right-6 md:left-30 bg-white/90 backdrop-blur-xl border border-gray-100 p-4 rounded-3xl z-20 shadow-2xl"
          >
            <div className="flex justify-between items-start mb-3">
              <div className="flex items-center gap-3">
                <img src={selectedIssue.image_url} className="w-12 h-12 rounded-xl object-cover" />
                <div>
                  <h3 className="font-bold text-sm">{selectedIssue.title}</h3>
                  <button
                    onClick={() => onProfileClick(selectedIssue.user_id)}
                    className="text-[10px] text-teal-600 font-bold"
                  >
                    @{selectedIssue.user_id}
                  </button>
                </div>
              </div>
              <button
                onClick={() => setSelectedIssue(null)}
                className="p-1 bg-gray-100 rounded-full text-gray-400"
              >
                <X size={16} />
              </button>
            </div>
            <div className="flex gap-2">
              <StatusBadge status={selectedIssue.status} />
              <PriorityBadge priority={selectedIssue.priority} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* UI Overlays */}
      <div className="absolute top-6 left-6 right-6 md:left-30 flex justify-between items-center z-10 pointer-events-none">
        <div className="bg-white/80 backdrop-blur-md border border-gray-100 p-1 rounded-full flex gap-1 pointer-events-auto shadow-lg">
          {['All', 'Roads', 'Garbage', 'Safety'].map(f => (
            <button key={f} className={cn("px-4 py-1.5 rounded-full text-xs font-bold transition-colors",
              f === 'All' ? "bg-teal-600 text-white" : "text-gray-500 hover:bg-gray-100"
            )}>
              {f}
            </button>
          ))}
        </div>
        <button className="w-10 h-10 bg-white/80 backdrop-blur-md border border-gray-100 rounded-full flex items-center justify-center text-gray-700 pointer-events-auto shadow-lg">
          <Filter size={20} />
        </button>
      </div>
    </div>
  );
};

const DashboardView = ({ issues, onStatusUpdate, onProfileClick }: { key?: React.Key, issues: Issue[], onStatusUpdate: (id: string | number, status: Issue['status']) => void, onProfileClick: (username: string) => void }) => {
  return (
    <div className="min-h-screen bg-gray-50 pb-20 pt-4 md:pt-24 md:pl-24">
      <div className="max-w-6xl mx-auto px-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Command Center</h1>
            <p className="text-gray-500 text-sm">Authority Dashboard • {issues.length} Active Reports</p>
          </div>
          <div className="flex gap-2">
            <div className="bg-white border border-gray-200 px-4 py-2 rounded-xl flex items-center gap-2 text-sm font-medium">
              <Filter size={16} />
              Filter by Priority
            </div>
            <div className="bg-teal-600 text-white px-4 py-2 rounded-xl text-sm font-bold">
              Export Report
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Stats */}
          <div className="lg:col-span-3 grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Total Reports', value: issues.length, color: 'text-blue-600' },
              { label: 'Critical', value: issues.filter(i => i.priority === 'CRITICAL').length, color: 'text-red-600' },
              { label: 'In Progress', value: issues.filter(i => i.status === 'IN_PROGRESS').length, color: 'text-orange-600' },
              { label: 'Resolved', value: issues.filter(i => i.status === 'RESOLVED').length, color: 'text-green-600' },
            ].map(stat => (
              <div key={stat.label} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
                <p className="text-xs font-bold text-gray-400 uppercase">{stat.label}</p>
                <p className={cn("text-2xl font-black mt-1", stat.color)}>{stat.value}</p>
              </div>
            ))}
          </div>

          {/* Issue Table */}
          <div className="lg:col-span-3 bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase">Issue</th>
                    <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase">Category</th>
                    <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase">Priority</th>
                    <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase">Trust</th>
                    <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase">Status</th>
                    <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {issues.map(issue => (
                    <tr key={issue.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <img src={issue.image_url} className="w-10 h-10 rounded-lg object-cover" />
                          <div>
                            <p className="font-bold text-sm truncate max-w-[200px]">{issue.title}</p>
                            <button
                              onClick={() => onProfileClick(issue.user_id)}
                              className="text-[10px] text-gray-400 hover:text-teal-600 transition-colors"
                            >
                              @{issue.user_id} • {formatTimeAgo(issue.created_at)}
                            </button>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-xs font-medium text-gray-600">{issue.category}</span>
                      </td>
                      <td className="px-6 py-4">
                        <PriorityBadge priority={issue.priority} />
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1">
                          <div className="w-12 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                            <div className="h-full bg-teal-500" style={{ width: `${issue.trust_score * 100}%` }} />
                          </div>
                          <span className="text-[10px] font-bold">{(issue.trust_score * 100).toFixed(0)}%</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge status={issue.status} />
                      </td>
                      <td className="px-6 py-4 text-right">
                        <select
                          value={issue.status}
                          onChange={(e) => onStatusUpdate(issue.id, e.target.value as Issue['status'])}
                          className="text-xs font-bold bg-gray-100 border-none rounded-lg px-2 py-1 focus:ring-2 focus:ring-teal-500"
                        >
                          <option value="REPORTED">Reported</option>
                          <option value="VERIFIED">Verified</option>
                          <option value="IN_PROGRESS">In Progress</option>
                          <option value="RESOLVED">Resolved</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// --- Admin Dashboard ---
const AdminDashboardView = ({ issues, user, onStatusUpdate, onAssignMunicipality, onLogout }: {
  issues: Issue[],
  user: any,
  onStatusUpdate: (id: string | number, status: Issue['status']) => void,
  onAssignMunicipality: (id: string | number, muniName: string) => void,
  onLogout: () => void,
}) => {
  const [activeTab, setActiveTab] = useState<AdminViewTab>('ISSUES');
  const [filterPriority, setFilterPriority] = useState('ALL');
  const [filterCategory, setFilterCategory] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [municipalities, setMunicipalities] = useState<Municipality[]>([]);
  const [newMuni, setNewMuni] = useState({ name: '', area: '', contact: '', pincode: '' });
  const [isLoading, setIsLoading] = useState(true);
  const isSuperAdmin = user?.email === SUPER_ADMIN_EMAIL;

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      const [fetchedAdmins, fetchedMunis] = await Promise.all([
        fetchAdmins(),
        fetchMunicipalities()
      ]);
      setAdmins(fetchedAdmins);
      setMunicipalities(fetchedMunis);
      setIsLoading(false);
    };
    loadData();

    // Subscribe to realtime updates for Admins and Municipalities
    const unsubscribeAdmins = client.subscribe(`databases.${DATABASE_ID}.collections.${ADMINS_COLLECTION_ID}.documents`, () => {
      fetchAdmins().then(setAdmins);
    });
    const unsubscribeMunis = client.subscribe(`databases.${DATABASE_ID}.collections.${MUNICIPALITIES_COLLECTION_ID}.documents`, () => {
      fetchMunicipalities().then(setMunicipalities);
    });

    return () => {
      unsubscribeAdmins();
      unsubscribeMunis();
    };
  }, []);

  const filteredIssues = issues.filter(i => {
    if (filterPriority !== 'ALL' && i.priority !== filterPriority) return false;
    if (filterCategory !== 'ALL' && i.category !== filterCategory) return false;
    if (filterStatus !== 'ALL' && i.status !== filterStatus) return false;
    return true;
  });

  const exportCSV = () => {
    const headers = ['Title', 'Category', 'Priority', 'Status', 'Trust Score', 'Location', 'User', 'Created'];
    const rows = filteredIssues.map(i => [
      i.title, i.category, i.priority, i.status,
      (i.trust_score * 100).toFixed(0) + '%',
      `${i.latitude},${i.longitude}`, i.user_id, i.created_at
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.map(c => `"${c}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `civicgram_report_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
  };

  const approveAdmin = async (email: string) => {
    const admin = admins.find(a => a.email === email);
    if (!admin || !admin.id) return;
    try {
      await databases.updateDocument(DATABASE_ID, ADMINS_COLLECTION_ID, admin.id, {
        status: 'approved',
        approved_at: new Date().toISOString()
      });
      setAdmins(admins.map(a => a.email === email ? { ...a, status: 'approved' as const, approved_at: new Date().toISOString() } : a));
    } catch (e) { console.error('Failed to approve admin', e); alert('Failed to approve admin'); }
  };

  const rejectAdmin = async (email: string) => {
    const admin = admins.find(a => a.email === email);
    if (!admin || !admin.id) return;
    if (!window.confirm("Are you sure you want to reject and delete this admin request?")) return;
    try {
      await databases.deleteDocument(DATABASE_ID, ADMINS_COLLECTION_ID, admin.id);
      setAdmins(admins.filter(a => a.email !== email));
    } catch (e) { console.error('Failed to reject admin', e); alert('Failed to reject admin'); }
  };

  const MUNI_AREAS: Record<string, string> = {
    // Tamil Nadu
    'Greater Chennai Corporation': 'Chennai, Tamil Nadu',
    'Coimbatore City Municipal Corporation': 'Coimbatore, Tamil Nadu',
    'Madurai City Municipal Corporation': 'Madurai, Tamil Nadu',
    'Tiruchirappalli City Municipal Corporation': 'Tiruchirappalli, Tamil Nadu',
    'Salem City Municipal Corporation': 'Salem, Tamil Nadu',
    'Tirunelveli City Municipal Corporation': 'Tirunelveli, Tamil Nadu',
    'Avadi City Municipal Corporation': 'Avadi, Tamil Nadu',
    'Tambaram City Municipal Corporation': 'Tambaram, Tamil Nadu',
    'Erode City Municipal Corporation': 'Erode, Tamil Nadu',
    'Vellore City Municipal Corporation': 'Vellore, Tamil Nadu',
    'Thoothukudi Municipal Corporation': 'Thoothukudi, Tamil Nadu',
    'Hosur Municipality': 'Hosur, Tamil Nadu',
    'Ooty Municipality': 'The Nilgiris, Tamil Nadu',
    'Kumbakonam Municipality': 'Thanjavur District, Tamil Nadu',
    'Kancheepuram Municipality': 'Kancheepuram, Tamil Nadu',
    // Maharashtra
    'Brihanmumbai Municipal Corporation (BMC)': 'Mumbai, Maharashtra',
    'Pune Municipal Corporation': 'Pune, Maharashtra',
    'Nagpur Municipal Corporation': 'Nagpur, Maharashtra',
    'Nashik Municipal Corporation': 'Nashik, Maharashtra',
    'Thane Municipal Corporation': 'Thane, Maharashtra',
    'Navi Mumbai Municipal Corporation': 'Navi Mumbai, Maharashtra',
    'Kalyan-Dombivali Municipal Corporation': 'Kalyan-Dombivali, Maharashtra',
    'Solapur Municipal Corporation': 'Solapur, Maharashtra',
    'Kolhapur Municipal Corporation': 'Kolhapur, Maharashtra',
    'Aurangabad City Municipal Corporation': 'Chhatrapati Sambhajinagar, Maharashtra',
    // Karnataka
    'Bruhat Bengaluru Mahanagara Palike (BBMP)': 'Bengaluru, Karnataka',
    'Hubli-Dharwad Municipal Corporation': 'Hubli-Dharwad, Karnataka',
    'Mysuru City Corporation': 'Mysuru, Karnataka',
    'Mangaluru City Corporation': 'Mangaluru, Karnataka',
    'Belagavi City Corporation': 'Belagavi, Karnataka',
    'Davanagere City Corporation': 'Davanagere, Karnataka',
    'Shivamogga City Municipal Corporation': 'Shivamogga, Karnataka',
    'Tumakuru City Municipal Corporation': 'Tumakuru, Karnataka',
    // Delhi
    'Municipal Corporation of Delhi (MCD)': 'Delhi NCT',
    'New Delhi Municipal Council (NDMC)': 'New Delhi, Delhi NCT',
    'Delhi Cantonment Board': 'Delhi Cantonment, Delhi NCT',
    // Telangana
    'Greater Hyderabad Municipal Corporation (GHMC)': 'Hyderabad, Telangana',
    'Warangal Municipal Corporation': 'Warangal, Telangana',
    'Karimnagar Municipal Corporation': 'Karimnagar, Telangana',
    'Nizamabad Municipal Corporation': 'Nizamabad, Telangana',
    'Khammam Municipal Corporation': 'Khammam, Telangana',
    // Andhra Pradesh
    'Greater Visakhapatnam Municipal Corporation': 'Visakhapatnam, Andhra Pradesh',
    'Vijayawada Municipal Corporation': 'Vijayawada, Andhra Pradesh',
    'Guntur Municipal Corporation': 'Guntur, Andhra Pradesh',
    'Kurnool Municipal Corporation': 'Kurnool, Andhra Pradesh',
    'Tirupati Urban Development Authority': 'Tirupati, Andhra Pradesh',
    // Kerala
    'Thiruvananthapuram Corporation': 'Thiruvananthapuram, Kerala',
    'Kochi Corporation': 'Kochi, Kerala',
    'Kozhikode Corporation': 'Kozhikode, Kerala',
    'Thrissur Corporation': 'Thrissur, Kerala',
    'Kollam Corporation': 'Kollam, Kerala',
    'Kannur Corporation': 'Kannur, Kerala',
    // Gujarat
    'Ahmedabad Municipal Corporation (AMC)': 'Ahmedabad, Gujarat',
    'Surat Municipal Corporation': 'Surat, Gujarat',
    'Baroda Municipal Corporation': 'Vadodara, Gujarat',
    'Rajkot Municipal Corporation': 'Rajkot, Gujarat',
    'Bhavnagar Municipal Corporation': 'Bhavnagar, Gujarat',
    'Gandhinagar Municipal Corporation': 'Gandhinagar, Gujarat',
    // West Bengal
    'Kolkata Municipal Corporation (KMC)': 'Kolkata, West Bengal',
    'Howrah Municipal Corporation': 'Howrah, West Bengal',
    'Asansol Municipal Corporation': 'Asansol, West Bengal',
    'Siliguri Municipal Corporation': 'Siliguri, West Bengal',
    'Durgapur Municipal Corporation': 'Durgapur, West Bengal',
    // Rajasthan
    'Jaipur Municipal Corporation': 'Jaipur, Rajasthan',
    'Jodhpur Municipal Corporation': 'Jodhpur, Rajasthan',
    'Kota Municipal Corporation': 'Kota, Rajasthan',
    'Bikaner Municipal Corporation': 'Bikaner, Rajasthan',
    'Ajmer Municipal Corporation': 'Ajmer, Rajasthan',
    // Uttar Pradesh
    'Lucknow Municipal Corporation': 'Lucknow, Uttar Pradesh',
    'Kanpur Municipal Corporation': 'Kanpur, Uttar Pradesh',
    'Agra Municipal Corporation': 'Agra, Uttar Pradesh',
    'Varanasi Municipal Corporation': 'Varanasi, Uttar Pradesh',
    'Prayagraj Municipal Corporation': 'Prayagraj, Uttar Pradesh',
    'Ghaziabad Municipal Corporation': 'Ghaziabad, Uttar Pradesh',
    'Meerut Municipal Corporation': 'Meerut, Uttar Pradesh',
    // Madhya Pradesh
    'Bhopal Municipal Corporation': 'Bhopal, Madhya Pradesh',
    'Indore Municipal Corporation': 'Indore, Madhya Pradesh',
    'Gwalior Municipal Corporation': 'Gwalior, Madhya Pradesh',
    'Jabalpur Municipal Corporation': 'Jabalpur, Madhya Pradesh',
    'Ujjain Municipal Corporation': 'Ujjain, Madhya Pradesh',
    // Punjab
    'Ludhiana Municipal Corporation': 'Ludhiana, Punjab',
    'Amritsar Municipal Corporation': 'Amritsar, Punjab',
    'Jalandhar Municipal Corporation': 'Jalandhar, Punjab',
    'Patiala Municipal Corporation': 'Patiala, Punjab',
    // Haryana
    'Faridabad Municipal Corporation': 'Faridabad, Haryana',
    'Gurugram Municipal Corporation': 'Gurugram, Haryana',
    'Ambala Municipal Corporation': 'Ambala, Haryana',
    'Panipat Municipal Corporation': 'Panipat, Haryana',
  };

  const MUNI_PINCODES: Record<string, string> = {
    // Tamil Nadu
    'Greater Chennai Corporation': '600001',
    'Coimbatore City Municipal Corporation': '641001',
    'Madurai City Municipal Corporation': '625001',
    'Tiruchirappalli City Municipal Corporation': '620001',
    'Salem City Municipal Corporation': '636001',
    'Tirunelveli City Municipal Corporation': '627001',
    'Avadi City Municipal Corporation': '600054',
    'Tambaram City Municipal Corporation': '600045',
    'Erode City Municipal Corporation': '638001',
    'Vellore City Municipal Corporation': '632001',
    'Thoothukudi Municipal Corporation': '628001',
    'Hosur Municipality': '635109',
    'Ooty Municipality': '643001',
    'Kumbakonam Municipality': '612001',
    'Kancheepuram Municipality': '631501',
    // Maharashtra
    'Brihanmumbai Municipal Corporation (BMC)': '400001',
    'Pune Municipal Corporation': '411001',
    'Nagpur Municipal Corporation': '440001',
    'Nashik Municipal Corporation': '422001',
    'Thane Municipal Corporation': '400601',
    'Navi Mumbai Municipal Corporation': '400703',
    'Kalyan-Dombivali Municipal Corporation': '421301',
    'Solapur Municipal Corporation': '413001',
    'Kolhapur Municipal Corporation': '416001',
    'Aurangabad City Municipal Corporation': '431001',
    // Karnataka
    'Bruhat Bengaluru Mahanagara Palike (BBMP)': '560001',
    'Hubli-Dharwad Municipal Corporation': '580001',
    'Mysuru City Corporation': '570001',
    'Mangaluru City Corporation': '575001',
    'Belagavi City Corporation': '590001',
    'Davanagere City Corporation': '577001',
    'Shivamogga City Municipal Corporation': '577201',
    'Tumakuru City Municipal Corporation': '572101',
    // Delhi
    'Municipal Corporation of Delhi (MCD)': '110001',
    'New Delhi Municipal Council (NDMC)': '110001',
    'Delhi Cantonment Board': '110010',
    // Telangana
    'Greater Hyderabad Municipal Corporation (GHMC)': '500001',
    'Warangal Municipal Corporation': '506001',
    'Karimnagar Municipal Corporation': '505001',
    'Nizamabad Municipal Corporation': '503001',
    'Khammam Municipal Corporation': '507001',
    // Andhra Pradesh
    'Greater Visakhapatnam Municipal Corporation': '530001',
    'Vijayawada Municipal Corporation': '520001',
    'Guntur Municipal Corporation': '522001',
    'Kurnool Municipal Corporation': '518001',
    'Tirupati Urban Development Authority': '517501',
    // Kerala
    'Thiruvananthapuram Corporation': '695001',
    'Kochi Corporation': '682001',
    'Kozhikode Corporation': '673001',
    'Thrissur Corporation': '680001',
    'Kollam Corporation': '691001',
    'Kannur Corporation': '670001',
    // Gujarat
    'Ahmedabad Municipal Corporation (AMC)': '380001',
    'Surat Municipal Corporation': '395001',
    'Baroda Municipal Corporation': '390001',
    'Rajkot Municipal Corporation': '360001',
    'Bhavnagar Municipal Corporation': '364001',
    'Gandhinagar Municipal Corporation': '382001',
    // West Bengal
    'Kolkata Municipal Corporation (KMC)': '700001',
    'Howrah Municipal Corporation': '711101',
    'Asansol Municipal Corporation': '713301',
    'Siliguri Municipal Corporation': '734001',
    'Durgapur Municipal Corporation': '713201',
    // Rajasthan
    'Jaipur Municipal Corporation': '302001',
    'Jodhpur Municipal Corporation': '342001',
    'Kota Municipal Corporation': '324001',
    'Bikaner Municipal Corporation': '334001',
    'Ajmer Municipal Corporation': '305001',
    // Uttar Pradesh
    'Lucknow Municipal Corporation': '226001',
    'Kanpur Municipal Corporation': '208001',
    'Agra Municipal Corporation': '282001',
    'Varanasi Municipal Corporation': '221001',
    'Prayagraj Municipal Corporation': '211001',
    'Ghaziabad Municipal Corporation': '201001',
    'Meerut Municipal Corporation': '250001',
    // Madhya Pradesh
    'Bhopal Municipal Corporation': '462001',
    'Indore Municipal Corporation': '452001',
    'Gwalior Municipal Corporation': '474001',
    'Jabalpur Municipal Corporation': '482001',
    'Ujjain Municipal Corporation': '456001',
    // Punjab
    'Ludhiana Municipal Corporation': '141001',
    'Amritsar Municipal Corporation': '143001',
    'Jalandhar Municipal Corporation': '144001',
    'Patiala Municipal Corporation': '147001',
    // Haryana
    'Faridabad Municipal Corporation': '121001',
    'Gurugram Municipal Corporation': '122001',
    'Ambala Municipal Corporation': '134001',
    'Panipat Municipal Corporation': '132103',
  };

  const addMunicipality = async () => {
    if (!newMuni.name.trim()) return;
    try {
      const response = await databases.createDocument(DATABASE_ID, MUNICIPALITIES_COLLECTION_ID, 'unique()', newMuni);
      const m: Municipality = { id: response.$id, ...newMuni };
      setMunicipalities([...municipalities, m]);
      setNewMuni({ name: '', area: '', contact: '', pincode: '' });
    } catch (e) { console.error('Failed to add municipality', e); alert('Failed to add municipality. Have you created the collection?'); }
  };

  const deleteMunicipality = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this municipality?")) return;
    try {
      await databases.deleteDocument(DATABASE_ID, MUNICIPALITIES_COLLECTION_ID, id);
      setMunicipalities(municipalities.filter(m => m.id !== id));
    } catch (e) { console.error('Failed to delete municipality', e); alert('Failed to delete municipality'); }
  };

/* Removed local assignMunicipality which lacked state access */

  const tabs: { id: AdminViewTab, label: string, icon: React.ReactNode }[] = [
    { id: 'ISSUES', label: 'Issues', icon: <ClipboardList size={18} /> },
    { id: 'APPROVE_ADMINS', label: 'Admins', icon: <UserCheck size={18} /> },
    { id: 'MUNICIPALITIES', label: 'Municipalities', icon: <Building2 size={18} /> },
    { id: 'ASSIGN', label: 'Assign', icon: <MapPin size={18} /> },
  ];

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <aside className="w-64 bg-gray-900 text-white min-h-screen p-6 flex flex-col fixed left-0 top-0 bottom-0 z-50">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 bg-teal-500 rounded-xl flex items-center justify-center font-bold text-lg">C</div>
          <div>
            <h2 className="font-bold text-sm">CivicGram</h2>
            <p className="text-[10px] text-gray-400">Admin Panel</p>
          </div>
        </div>
        <nav className="flex-1 space-y-1">
          {tabs.map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={cn("w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all",
                activeTab === tab.id ? "bg-teal-600 text-white" : "text-gray-400 hover:text-white hover:bg-gray-800"
              )}>
              {tab.icon} {tab.label}
            </button>
          ))}
        </nav>
        <div className="border-t border-gray-700 pt-4 mt-4">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 bg-teal-600 rounded-full flex items-center justify-center text-xs font-bold">{user?.name?.charAt(0) || 'A'}</div>
            <div className="truncate">
              <p className="text-xs font-bold truncate">{user?.name || 'Admin'}</p>
              <p className="text-[10px] text-gray-500 truncate">{user?.email}</p>
            </div>
          </div>
          <button onClick={onLogout} className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-400 hover:text-red-300 hover:bg-gray-800 rounded-xl transition-all">
            <LogOut size={16} /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 ml-64 p-8">
        {activeTab === 'ISSUES' && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Issues</h1>
                <p className="text-sm text-gray-500">{filteredIssues.length} of {issues.length} reports</p>
              </div>
              <button onClick={exportCSV} className="bg-teal-600 text-white px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 hover:bg-teal-700"><Download size={16} /> Export CSV</button>
            </div>
            <div className="flex gap-3 mb-6 flex-wrap">
              <select value={filterPriority} onChange={e => setFilterPriority(e.target.value)} className="bg-white border border-gray-200 rounded-xl px-4 py-2 text-sm font-medium">
                <option value="ALL">All Priorities</option>
                <option value="CRITICAL">Critical</option><option value="HIGH">High</option><option value="MEDIUM">Medium</option><option value="LOW">Low</option>
              </select>
              <select value={filterCategory} onChange={e => setFilterCategory(e.target.value)} className="bg-white border border-gray-200 rounded-xl px-4 py-2 text-sm font-medium">
                <option value="ALL">All Categories</option>
                {['Roads', 'Garbage', 'Water', 'Safety', 'Power', 'Parks', 'Other'].map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="bg-white border border-gray-200 rounded-xl px-4 py-2 text-sm font-medium">
                <option value="ALL">All Statuses</option>
                <option value="REPORTED">Reported</option><option value="VERIFIED">Verified</option><option value="IN_PROGRESS">In Progress</option><option value="RESOLVED">Resolved</option>
              </select>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              {[
                { label: 'Total', value: issues.length, color: 'text-blue-600' },
                { label: 'Critical', value: issues.filter(i => i.priority === 'CRITICAL').length, color: 'text-red-600' },
                { label: 'In Progress', value: issues.filter(i => i.status === 'IN_PROGRESS').length, color: 'text-orange-600' },
                { label: 'Resolved', value: issues.filter(i => i.status === 'RESOLVED').length, color: 'text-green-600' },
              ].map(s => (
                <div key={s.label} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
                  <p className="text-xs font-bold text-gray-400 uppercase">{s.label}</p>
                  <p className={cn("text-2xl font-black mt-1", s.color)}>{s.value}</p>
                </div>
              ))}
            </div>
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead><tr className="bg-gray-50 border-b border-gray-100">
                    <th className="px-5 py-3 text-xs font-bold text-gray-400 uppercase">Issue</th>
                    <th className="px-5 py-3 text-xs font-bold text-gray-400 uppercase">Category</th>
                    <th className="px-5 py-3 text-xs font-bold text-gray-400 uppercase">Priority</th>
                    <th className="px-5 py-3 text-xs font-bold text-gray-400 uppercase">Trust</th>
                    <th className="px-5 py-3 text-xs font-bold text-gray-400 uppercase">Status</th>
                    <th className="px-5 py-3 text-xs font-bold text-gray-400 uppercase text-right">Actions</th>
                  </tr></thead>
                  <tbody className="divide-y divide-gray-50">
                    {filteredIssues.map(issue => (
                      <tr key={issue.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-5 py-3"><div className="flex items-center gap-3"><img src={issue.image_url} className="w-10 h-10 rounded-lg object-cover" /><div><p className="font-bold text-sm truncate max-w-[200px]">{issue.title}</p><p className="text-[10px] text-gray-400">@{issue.user_id}</p></div></div></td>
                        <td className="px-5 py-3"><span className="text-xs font-medium">{issue.category}</span></td>
                        <td className="px-5 py-3"><PriorityBadge priority={issue.priority} /></td>
                        <td className="px-5 py-3"><span className="text-xs font-bold">{(issue.trust_score * 100).toFixed(0)}%</span></td>
                        <td className="px-5 py-3"><StatusBadge status={issue.status} /></td>
                        <td className="px-5 py-3 text-right">
                          <select value={issue.status} onChange={e => onStatusUpdate(issue.id, e.target.value as Issue['status'])} className="text-xs font-bold bg-gray-100 rounded-lg px-2 py-1">
                            <option value="REPORTED">Reported</option><option value="VERIFIED">Verified</option><option value="IN_PROGRESS">In Progress</option><option value="RESOLVED">Resolved</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filteredIssues.length === 0 && <p className="text-center py-10 text-gray-400 text-sm">No issues match filters.</p>}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'APPROVE_ADMINS' && (
          <div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Admin Management</h1>
            <p className="text-sm text-gray-500 mb-6">{isSuperAdmin ? 'Approve or reject admin registrations.' : 'Only the super admin can manage this.'}</p>
            {isSuperAdmin && (
              <>
                <h2 className="text-lg font-bold text-gray-800 mb-3">Pending Requests</h2>
                {admins.filter(a => a.status === 'pending').length === 0 ? <p className="text-gray-400 text-sm mb-6">No pending requests.</p> : (
                  <div className="space-y-3 mb-8">
                    {admins.filter(a => a.status === 'pending').map(admin => (
                      <div key={admin.email} className="bg-white border border-gray-100 rounded-2xl p-4 flex items-center justify-between shadow-sm">
                        <div><p className="font-bold text-sm">{admin.name}</p><p className="text-xs text-gray-500">{admin.email}</p></div>
                        <div className="flex gap-2">
                          <button onClick={() => approveAdmin(admin.email)} className="bg-green-500 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1 hover:bg-green-600"><UserCheck size={14} /> Approve</button>
                          <button onClick={() => rejectAdmin(admin.email)} className="bg-red-500 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1 hover:bg-red-600"><UserX size={14} /> Reject</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <h2 className="text-lg font-bold text-gray-800 mb-3">Approved Admins</h2>
                <div className="space-y-2">
                  <div className="bg-teal-50 border border-teal-100 rounded-2xl p-4">
                    <p className="font-bold text-sm text-teal-800">Joe Shan Neeraj <span className="text-[10px] bg-teal-600 text-white px-2 py-0.5 rounded-full ml-2">Super Admin</span></p>
                    <p className="text-xs text-teal-600">{SUPER_ADMIN_EMAIL}</p>
                  </div>
                  {admins.filter(a => a.status === 'approved').map(admin => (
                    <div key={admin.email} className="bg-white border border-gray-100 rounded-2xl p-4 flex items-center justify-between shadow-sm">
                      <div><p className="font-bold text-sm">{admin.name}</p><p className="text-xs text-gray-500">{admin.email}</p></div>
                      <button onClick={() => rejectAdmin(admin.email)} className="text-xs text-red-400 hover:text-red-600 font-medium">Remove</button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === 'MUNICIPALITIES' && (
          <div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Municipalities</h1>
            <p className="text-sm text-gray-500 mb-6">Manage municipalities that handle civic issues.</p>
            <div className="bg-white border border-gray-100 rounded-2xl p-5 mb-6 shadow-sm">
              <h3 className="text-sm font-bold text-gray-700 mb-3">Add Municipality</h3>
              <div className="flex gap-3 flex-wrap">
                <select
                  value={newMuni.name}
                  onChange={e => {
                    const name = e.target.value;
                    setNewMuni({ ...newMuni, name, area: MUNI_AREAS[name] || '', pincode: MUNI_PINCODES[name] || '' });
                  }}
                  className="flex-1 min-w-[200px] bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-medium text-gray-700 focus:ring-2 focus:ring-teal-500 focus:outline-none"
                >
                  <option value="">-- Select Municipality --</option>
                  <optgroup label="Tamil Nadu">
                    <option>Greater Chennai Corporation</option>
                    <option>Coimbatore City Municipal Corporation</option>
                    <option>Madurai City Municipal Corporation</option>
                    <option>Tiruchirappalli City Municipal Corporation</option>
                    <option>Salem City Municipal Corporation</option>
                    <option>Tirunelveli City Municipal Corporation</option>
                    <option>Avadi City Municipal Corporation</option>
                    <option>Tambaram City Municipal Corporation</option>
                    <option>Erode City Municipal Corporation</option>
                    <option>Vellore City Municipal Corporation</option>
                    <option>Thoothukudi Municipal Corporation</option>
                    <option>Hosur Municipality</option>
                    <option>Ooty Municipality</option>
                    <option>Kumbakonam Municipality</option>
                    <option>Kancheepuram Municipality</option>
                  </optgroup>
                  <optgroup label="Maharashtra">
                    <option>Brihanmumbai Municipal Corporation (BMC)</option>
                    <option>Pune Municipal Corporation</option>
                    <option>Nagpur Municipal Corporation</option>
                    <option>Nashik Municipal Corporation</option>
                    <option>Thane Municipal Corporation</option>
                    <option>Navi Mumbai Municipal Corporation</option>
                    <option>Kalyan-Dombivali Municipal Corporation</option>
                    <option>Solapur Municipal Corporation</option>
                    <option>Kolhapur Municipal Corporation</option>
                    <option>Aurangabad City Municipal Corporation</option>
                  </optgroup>
                  <optgroup label="Karnataka">
                    <option>Bruhat Bengaluru Mahanagara Palike (BBMP)</option>
                    <option>Hubli-Dharwad Municipal Corporation</option>
                    <option>Mysuru City Corporation</option>
                    <option>Mangaluru City Corporation</option>
                    <option>Belagavi City Corporation</option>
                    <option>Davanagere City Corporation</option>
                    <option>Shivamogga City Municipal Corporation</option>
                    <option>Tumakuru City Municipal Corporation</option>
                  </optgroup>
                  <optgroup label="Delhi">
                    <option>Municipal Corporation of Delhi (MCD)</option>
                    <option>New Delhi Municipal Council (NDMC)</option>
                    <option>Delhi Cantonment Board</option>
                  </optgroup>
                  <optgroup label="Telangana">
                    <option>Greater Hyderabad Municipal Corporation (GHMC)</option>
                    <option>Warangal Municipal Corporation</option>
                    <option>Karimnagar Municipal Corporation</option>
                    <option>Nizamabad Municipal Corporation</option>
                    <option>Khammam Municipal Corporation</option>
                  </optgroup>
                  <optgroup label="Andhra Pradesh">
                    <option>Greater Visakhapatnam Municipal Corporation</option>
                    <option>Vijayawada Municipal Corporation</option>
                    <option>Guntur Municipal Corporation</option>
                    <option>Kurnool Municipal Corporation</option>
                    <option>Tirupati Urban Development Authority</option>
                  </optgroup>
                  <optgroup label="Kerala">
                    <option>Thiruvananthapuram Corporation</option>
                    <option>Kochi Corporation</option>
                    <option>Kozhikode Corporation</option>
                    <option>Thrissur Corporation</option>
                    <option>Kollam Corporation</option>
                    <option>Kannur Corporation</option>
                  </optgroup>
                  <optgroup label="Gujarat">
                    <option>Ahmedabad Municipal Corporation (AMC)</option>
                    <option>Surat Municipal Corporation</option>
                    <option>Baroda Municipal Corporation</option>
                    <option>Rajkot Municipal Corporation</option>
                    <option>Bhavnagar Municipal Corporation</option>
                    <option>Gandhinagar Municipal Corporation</option>
                  </optgroup>
                  <optgroup label="West Bengal">
                    <option>Kolkata Municipal Corporation (KMC)</option>
                    <option>Howrah Municipal Corporation</option>
                    <option>Asansol Municipal Corporation</option>
                    <option>Siliguri Municipal Corporation</option>
                    <option>Durgapur Municipal Corporation</option>
                  </optgroup>
                  <optgroup label="Rajasthan">
                    <option>Jaipur Municipal Corporation</option>
                    <option>Jodhpur Municipal Corporation</option>
                    <option>Kota Municipal Corporation</option>
                    <option>Bikaner Municipal Corporation</option>
                    <option>Ajmer Municipal Corporation</option>
                  </optgroup>
                  <optgroup label="Uttar Pradesh">
                    <option>Lucknow Municipal Corporation</option>
                    <option>Kanpur Municipal Corporation</option>
                    <option>Agra Municipal Corporation</option>
                    <option>Varanasi Municipal Corporation</option>
                    <option>Prayagraj Municipal Corporation</option>
                    <option>Ghaziabad Municipal Corporation</option>
                    <option>Meerut Municipal Corporation</option>
                  </optgroup>
                  <optgroup label="Madhya Pradesh">
                    <option>Bhopal Municipal Corporation</option>
                    <option>Indore Municipal Corporation</option>
                    <option>Gwalior Municipal Corporation</option>
                    <option>Jabalpur Municipal Corporation</option>
                    <option>Ujjain Municipal Corporation</option>
                  </optgroup>
                  <optgroup label="Punjab">
                    <option>Ludhiana Municipal Corporation</option>
                    <option>Amritsar Municipal Corporation</option>
                    <option>Jalandhar Municipal Corporation</option>
                    <option>Patiala Municipal Corporation</option>
                  </optgroup>
                  <optgroup label="Haryana">
                    <option>Faridabad Municipal Corporation</option>
                    <option>Gurugram Municipal Corporation</option>
                    <option>Ambala Municipal Corporation</option>
                    <option>Panipat Municipal Corporation</option>
                  </optgroup>
                </select>
                <input value={newMuni.area} onChange={e => setNewMuni({ ...newMuni, area: e.target.value })} placeholder="Area / Zone" className="flex-1 min-w-[150px] bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm" />
                <input value={newMuni.pincode} readOnly placeholder="Pincode" className="w-28 bg-teal-50 border border-teal-200 rounded-xl px-4 py-2.5 text-sm font-bold text-teal-700 cursor-default" />
                <input value={newMuni.contact} onChange={e => setNewMuni({ ...newMuni, contact: e.target.value })} placeholder="Contact" className="flex-1 min-w-[150px] bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm" />
                <button onClick={addMunicipality} className="bg-teal-600 text-white px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 hover:bg-teal-700"><Plus size={16} /> Add</button>
              </div>
            </div>
            <div className="space-y-3">
              {municipalities.length === 0 && <p className="text-gray-400 text-sm text-center py-8">No municipalities added yet.</p>}
              {municipalities.map(m => (
                <div key={m.id} className="bg-white border border-gray-100 rounded-2xl p-4 flex items-center justify-between shadow-sm">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center text-blue-600"><Building2 size={20} /></div>
                    <div><p className="font-bold text-sm">{m.name}</p><p className="text-xs text-gray-500">{m.area}{m.pincode ? ` • ${m.pincode}` : ''} • {m.contact}</p></div>
                  </div>
                  <button onClick={() => deleteMunicipality(m.id)} className="text-xs text-red-400 hover:text-red-600 font-medium">Delete</button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'ASSIGN' && (
          <div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Assign Municipality</h1>
            <p className="text-sm text-gray-500 mb-6">Assign a municipality to handle each reported issue.</p>
            {municipalities.length === 0 ? (
              <div className="bg-yellow-50 border border-yellow-200 text-yellow-700 px-6 py-4 rounded-2xl text-sm">
                No municipalities added yet. Go to the <strong>Municipalities</strong> tab first.
              </div>
            ) : (
              <div className="space-y-3">
                {issues.map(issue => (
                  <div key={issue.id} className="bg-white border border-gray-100 rounded-2xl p-4 flex items-center justify-between shadow-sm">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <img src={issue.image_url} className="w-12 h-12 rounded-xl object-cover flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="font-bold text-sm truncate">{issue.title}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[10px] text-gray-400">{issue.category}</span>
                          <PriorityBadge priority={issue.priority} />
                        </div>
                      </div>
                    </div>
                    <select value={issue.assigned_municipality || ''} onChange={e => onAssignMunicipality(issue.id, e.target.value)}
                      className="ml-4 bg-gray-50 border border-gray-200 rounded-xl px-4 py-2 text-sm font-medium min-w-[180px]">
                      <option value="">Unassigned</option>
                      {municipalities.map(m => <option key={m.id} value={m.name}>{m.name} ({m.area})</option>)}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

const ProfileView = ({ issues, onUpvote, user, onLogout, onDeleteIssue, onProfileClick, onCommentClick, isPublic = false, targetUser = null }: { key?: React.Key, issues: Issue[], onUpvote: (id: string | number) => void, user: any, onLogout?: () => void, onDeleteIssue?: (id: string | number) => void, onProfileClick: (username: string) => void, onCommentClick?: (id: string | number) => void, isPublic?: boolean, targetUser?: any }) => {
  const [activeTab, setActiveTab] = useState<'REPORTS' | 'LIKED' | 'FOLLOWING'>('REPORTS');
  const displayUser = isPublic ? targetUser : user;
  const username = displayUser?.name || displayUser?.user_id || (typeof displayUser === 'string' ? displayUser : 'User');

  const userIssues = issues.filter(issue => issue.user_id === username);
  const totalUpvotes = userIssues.reduce((sum, issue) => sum + issue.upvotes, 0);
  const resolvedIssues = userIssues.filter(issue => issue.status === 'RESOLVED').length;

  return (
    <div className="pb-20 pt-4 md:pt-24 md:pl-24 min-h-screen bg-gray-50">
      <div className="max-w-xl mx-auto px-4">
        {/* Back Button for Public Profile */}
        {isPublic && (
          <button
            onClick={() => onProfileClick('')}
            className="mb-4 flex items-center gap-1 text-teal-600 font-bold text-sm"
          >
            <ChevronRight size={20} className="rotate-180" />
            Back to Feed
          </button>
        )}

        {/* Profile Header */}
        <div className="flex flex-col items-center mb-8 bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
          <div className="w-24 h-24 bg-gradient-to-tr from-teal-400 to-teal-600 rounded-full flex items-center justify-center text-white text-3xl font-bold mb-4 shadow-lg shadow-teal-200">
            {username.charAt(0).toUpperCase()}
          </div>
          <h1 className="text-2xl font-bold">{username}</h1>
          {displayUser?.email && !isPublic && <p className="text-gray-500 text-sm">{displayUser.email}</p>}

          {!isPublic && onLogout && (
            <button
              onClick={onLogout}
              className="mt-4 px-6 py-2 bg-red-50 text-red-600 rounded-xl text-sm font-bold border border-red-100 hover:bg-red-100 transition-colors"
            >
              Logout
            </button>
          )}

          {isPublic && (
            <button className="mt-4 px-8 py-2 bg-teal-600 text-white rounded-xl text-sm font-bold shadow-lg shadow-teal-200 active:scale-95 transition-transform">
              Follow
            </button>
          )}

          <div className="flex gap-2 mt-4">
            <span className="bg-blue-50 text-blue-600 px-3 py-1 rounded-full text-xs font-bold border border-blue-100">Verified Citizen</span>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          <div className="bg-white p-4 rounded-2xl text-center border border-gray-100 shadow-sm">
            <p className="text-2xl font-black text-teal-600">{userIssues.length}</p>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Reports</p>
          </div>
          <div className="bg-white p-4 rounded-2xl text-center border border-gray-100 shadow-sm">
            <p className="text-2xl font-black text-blue-600">{totalUpvotes}</p>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Impact</p>
          </div>
          <div className="bg-white p-4 rounded-2xl text-center border border-gray-100 shadow-sm">
            <p className="text-2xl font-black text-green-600">{resolvedIssues}</p>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Fixed</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-200 mb-6 gap-8 px-2">
          {['REPORTS', 'LIKED', 'FOLLOWING'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab as any)}
              className={cn(
                "pb-2 text-xs font-bold uppercase tracking-widest transition-colors relative",
                activeTab === tab ? "text-teal-600" : "text-gray-400"
              )}
            >
              {tab}
              {activeTab === tab && (
                <motion.div layoutId="activeTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-teal-600" />
              )}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="mb-6">
          <div className="space-y-4">
            {activeTab === 'REPORTS' && (
              userIssues.length === 0 ? (
                <div className="text-center py-10 bg-white rounded-3xl border border-dashed border-gray-200">
                  <p className="text-gray-400 font-medium">No reports found.</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {userIssues.map(issue => (
                    <IssueCard
                      key={issue.id}
                      issue={issue}
                      onUpvote={onUpvote}
                      onDelete={!isPublic ? onDeleteIssue : undefined}
                      onProfileClick={onProfileClick}
                      onCommentClick={onCommentClick}
                    />
                  ))}
                </div>
              )
            )}
            {activeTab === 'LIKED' && (
              <div className="text-center py-10 text-gray-400">Liked posts will appear here.</div>
            )}
            {activeTab === 'FOLLOWING' && (
              <div className="text-center py-10 text-gray-400">Following list will appear here.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// --- Comments Modal ---
const CommentsModal = ({ issueId, onClose, currentUser }: { issueId: string | number, onClose: () => void, currentUser: any }) => {
  const [comments, setComments] = useState<Comment[]>([]);
  const [newText, setNewText] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    const fetchComments = async () => {
      try {
        if (!COMMENTS_COLLECTION_ID || COMMENTS_COLLECTION_ID === '') {
          console.warn("COMMENTS_COLLECTION_ID not set, simulating empty comments.");
          setFetching(false);
          return;
        }
        const res = await databases.listDocuments(DATABASE_ID, COMMENTS_COLLECTION_ID, [
          Query.equal('issue_id', issueId.toString()),
          Query.orderDesc('created_at')
        ]);
        setComments(res.documents.map((d: any) => ({
          id: d.$id,
          issue_id: d.issue_id,
          user_id: d.user_id,
          text: d.text,
          created_at: d.created_at
        })));
      } catch (err) {
        console.error("Failed to fetch comments", err);
      } finally {
        setFetching(false);
      }
    };
    fetchComments();
  }, [issueId]);

  const handlePost = async () => {
    if (!newText.trim()) return;

    if (!COMMENTS_COLLECTION_ID || COMMENTS_COLLECTION_ID === '') {
      alert("Comments collection is not configured in .env.local yet!");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        issue_id: issueId.toString(),
        user_id: currentUser?.name || 'anonymous',
        text: newText.trim(),
        created_at: new Date().toISOString()
      };
      const res = await databases.createDocument(DATABASE_ID, COMMENTS_COLLECTION_ID, 'unique()', payload);
      setComments([{
        id: res.$id,
        issue_id: res.issue_id,
        user_id: res.user_id,
        text: res.text,
        created_at: res.created_at
      } as Comment, ...comments]);
      setNewText('');

      // Update comment count on issue in background
      try {
        const issueRes = await databases.getDocument(DATABASE_ID, COLLECTION_ID, issueId.toString());
        await databases.updateDocument(DATABASE_ID, COLLECTION_ID, issueId.toString(), {
          comment_count: (issueRes.comment_count || 0) + 1
        });
      } catch (e) { console.error("Could not update comment count on issue") }

    } catch (err) {
      console.error(err);
      alert("Failed to post comment.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[2000] flex items-end md:items-center justify-center bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <motion.div
        initial={{ y: "100%", opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: "100%", opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full md:w-[400px] md:h-[600px] h-[80vh] rounded-t-3xl md:rounded-3xl flex flex-col shadow-2xl relative"
      >
        {/* Header */}
        <div className="flex justify-between items-center p-4 border-b border-gray-100">
          <h3 className="font-bold text-lg">Comments</h3>
          <button onClick={onClose} className="p-2 bg-gray-50 rounded-full hover:bg-gray-100 text-gray-500">
            <X size={20} />
          </button>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {fetching ? (
            <div className="text-center text-sm text-gray-400 py-10">Loading comments...</div>
          ) : comments.length === 0 ? (
            <div className="text-center text-sm text-gray-400 py-10">No comments yet. Be the first to start the discussion!</div>
          ) : (
            comments.map(c => (
              <div key={c.id} className="flex gap-3">
                <div className="w-8 h-8 rounded-full bg-teal-100 flex items-center justify-center text-teal-800 font-bold text-xs shrink-0">
                  {c.user_id.substring(0, 2).toUpperCase()}
                </div>
                <div>
                  <p className="text-xs font-bold text-gray-800">{c.user_id} <span className="text-[10px] font-normal text-gray-400 ml-1">{formatTimeAgo(c.created_at)}</span></p>
                  <p className="text-sm text-gray-600 mt-1">{c.text}</p>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Input */}
        <div className="p-4 border-t border-gray-100 bg-gray-50 md:rounded-b-3xl flex gap-2">
          <input
            type="text"
            value={newText}
            onChange={e => setNewText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handlePost()}
            placeholder="Add a comment..."
            className="flex-1 bg-white border border-gray-200 rounded-full px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <button
            onClick={handlePost}
            disabled={loading || !newText.trim()}
            className="bg-teal-600 text-white rounded-full px-4 font-bold text-sm disabled:opacity-50 transition-opacity flex items-center justify-center"
          >
            {loading ? '...' : 'Post'}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [view, setView] = useState<ViewType>('FEED');
  const [issues, setIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [adminPending, setAdminPending] = useState(false);
  const [userLocation, setUserLocation] = useState<{ lat: number, lng: number } | null>(null);
  const [selectedProfileUser, setSelectedProfileUser] = useState<string | null>(null);
  const [activeCommentsIssueId, setActiveCommentsIssueId] = useState<string | number | null>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);

  const handleProfileClick = (username: string) => {
    if (!username) {
      setSelectedProfileUser(null);
      return;
    }
    if (username === user?.name) {
      setView('PROFILE');
      setSelectedProfileUser(null);
    } else {
      setSelectedProfileUser(username);
    }
  };

  const checkUserSession = async () => {
    try {
      const session = await account.get();
      setUser(session);

      // Check their status in Appwrite unconditionally
      const adminStatus = await checkAdminStatus(session.email);
      const loginMode = localStorage.getItem('civicgram_login_mode');

      if (adminStatus === 'super' || adminStatus === 'approved') {
        setIsAdminMode(true);
      } else if (adminStatus === 'pending') {
        setAdminPending(true);
      } else if (loginMode === 'admin') {
        // New admin request — add to pending list in Appwrite
        try {
          await databases.createDocument(DATABASE_ID, ADMINS_COLLECTION_ID, 'unique()', {
            email: session.email, name: session.name, status: 'pending', requested_at: new Date().toISOString()
          });
          console.log("Successfully created admin request in Appwrite");
        } catch (e: any) {
          console.error('Failed to create admin request:', e);
          alert(`Failed to save admin request to cloud. Error: ${e.message}`);
        }
        setAdminPending(true);
      }

      // Clean up the temporary login flag
      if (loginMode) {
        localStorage.removeItem('civicgram_login_mode');
      }
    } catch (error) {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const syncOfflineReports = async () => {
    const queue = JSON.parse(localStorage.getItem('CIVICGRAM_PENDING_REPORTS') || '[]');
    if (queue.length === 0 || isSyncing) return;

    setIsSyncing(true);
    console.log(`Syncing ${queue.length} offline reports...`);
    
    const remaining = [];
    for (const report of queue) {
      try {
        await databases.createDocument(DATABASE_ID, COLLECTION_ID, 'unique()', report.payload);
        const newNotif = {
          id: Date.now(),
          title: 'Sync Complete',
          message: `Offline report "${report.payload.title}" has been uploaded successfully.`,
          type: 'success',
          timestamp: new Date()
        };
        setNotifications(prev => [newNotif, ...prev]);
      } catch (err) {
        console.error("Failed to sync report", err);
        remaining.push(report);
      }
    }

    localStorage.setItem('CIVICGRAM_PENDING_REPORTS', JSON.stringify(remaining));
    setIsSyncing(false);
    if (remaining.length === 0) fetchIssues();
  };

  const fetchIssues = async () => {
    try {
      setLoading(true);
      const response = await databases.listDocuments(
        DATABASE_ID,
        COLLECTION_ID,
        [Query.orderDesc('$createdAt')]
      );

      // Map Appwrite documents to our Issue type
      const mappedIssues: Issue[] = response.documents.map(doc => ({
        id: doc.$id,
        title: doc.title,
        description: doc.description,
        category: doc.category,
        image_url: doc.image_url,
        latitude: doc.latitude,
        longitude: doc.longitude,
        status: doc.status,
        priority: doc.priority,
        trust_score: doc.trust_score,
        is_verified: doc.is_verified,
        user_id: doc.user_id,
        upvotes: doc.upvotes,
        comment_count: doc.comment_count,
        assigned_municipality: doc.assigned_municipality,
        created_at: doc.$createdAt,
      }));

      setIssues(mappedIssues);
    } catch (error) {
      console.error('Error fetching from Appwrite:', error);
      // Fallback for when Appwrite is not yet configured or fails:
      console.warn("Appwrite not configured or failed. Falling back to empty state. Please verify your .env.local variables and Appwrite permissions.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkUserSession();
  }, []);

  useEffect(() => {
    if (!user) return;
    
    fetchIssues();

    // Realtime Subscriptions for global app state
    const unsubscribeIssues = client.subscribe(`databases.${DATABASE_ID}.collections.${COLLECTION_ID}.documents`, (response: any) => {
      const updatedDoc = response.payload;
      const eventType = response.events[0]; 

      if (eventType.includes('.update')) {
        setIssues(prevIssues => {
          const oldIssue = prevIssues.find(i => i.id === updatedDoc.$id);
          if (oldIssue && oldIssue.status !== updatedDoc.status && updatedDoc.user_id === user?.name) {
            const newNotif = {
              id: Date.now(),
              title: 'Status Updated',
              message: `Your report "${updatedDoc.title}" is now ${updatedDoc.status.replace('_', ' ')}`,
              type: 'info' as const,
              timestamp: new Date()
            };
            setNotifications(prev => [newNotif, ...prev]);
          }
          return prevIssues;
        });
      }
      fetchIssues(); 
    });

    const unsubscribeAdmins = client.subscribe(`databases.${DATABASE_ID}.collections.${ADMINS_COLLECTION_ID}.documents`, () => {
      checkUserSession();
    });

    // Detect user location
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const loc = { lat: position.coords.latitude, lng: position.coords.longitude };
          setUserLocation(loc);
        },
        (error) => console.warn("Geolocation error:", error)
      );
    }

    const handleOnline = () => {
      setIsOffline(false);
      syncOfflineReports();
    };
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    if (navigator.onLine) syncOfflineReports();

    return () => {
      unsubscribeIssues();
      unsubscribeAdmins();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [user?.$id]);

  const handleLogout = async () => {
    try {
      await account.deleteSession('current');
      setUser(null);
      setIsAdminMode(false);
      setAdminPending(false);
      localStorage.removeItem('civicgram_admin_active');
      localStorage.removeItem('civicgram_login_mode');
      setView('FEED');
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const handleUpvote = async (id: number | string) => {
    // Optimistic UI update
    setIssues(issues.map(issue =>
      issue.id === id ? { ...issue, upvotes: issue.upvotes + 1 } : issue
    ));

    // Server update
    try {
      const issueToUpdate = issues.find(i => i.id === id);
      if (!issueToUpdate) return;

      await databases.updateDocument(
        DATABASE_ID,
        COLLECTION_ID,
        id.toString(),
        { upvotes: issueToUpdate.upvotes + 1 }
      );
    } catch (error) {
      console.error('Failed to upvote in Appwrite', error);
      // Revert optimistic update on failure
      fetchIssues();
    }
  };

  const handleStatusUpdate = async (id: number | string, status: Issue['status']) => {
    // Optimistic UI update
    setIssues(issues.map(issue =>
      issue.id === id ? { ...issue, status } : issue
    ));

    // Server Update
    try {
      await databases.updateDocument(
        DATABASE_ID,
        COLLECTION_ID,
        id.toString(),
        { status }
      );
    } catch (error) {
      console.error('Failed to update status in Appwrite', error);
      fetchIssues();
    }
  };

  const handleDeleteIssue = async (id: number | string) => {
    if (!window.confirm("Are you sure you want to delete this report?")) return;

    // Optimistic UI update
    setIssues(issues.filter(issue => issue.id !== id));

    try {
      await databases.deleteDocument(DATABASE_ID, COLLECTION_ID, id.toString());
    } catch (error) {
      console.error('Failed to delete issue in Appwrite', error);
      alert("Failed to delete issue.");
      fetchIssues();
    }
  };

  const handleAssignMunicipality = async (id: number | string, assigned_municipality: string) => {
    // Optimistic UI update
    setIssues(issues.map(issue =>
      issue.id === id ? { ...issue, assigned_municipality } : issue
    ));

    // Server Update
    try {
      await databases.updateDocument(
        DATABASE_ID,
        COLLECTION_ID,
        id.toString(),
        { assigned_municipality }
      );
    } catch (error) {
      console.error('Failed to assign municipality in Appwrite', error);
      fetchIssues();
    }
  };

  const handleIssueCreated = async (newIssueData: Omit<Issue, 'id'>, imageFile?: File | null) => {
    try {
      setLoading(true);

      let finalImageUrl = newIssueData.image_url;

      // Handle Image Upload to Appwrite Storage if we have a file
      if (imageFile) {
        try {
          // Compress the image before uploading to save Appwrite storage limits
          const options = {
            maxSizeMB: 0.5, // 500 KB limit
            maxWidthOrHeight: 1920,
            useWebWorker: true,
          };

          console.log(`Original file size: ${(imageFile.size / 1024 / 1024).toFixed(2)} MB`);
          const compressedBlob = await imageCompression(imageFile, options);
          console.log(`Compressed file size: ${(compressedBlob.size / 1024 / 1024).toFixed(2)} MB`);

          // Appwrite requires a File object, not a Blob
          const compressedFile = new File(
            [compressedBlob],
            imageFile.name || 'photo.jpg',
            { type: compressedBlob.type || 'image/jpeg' }
          );

          const uploadedFile = await storage.createFile(
            BUCKET_ID,
            ID.unique(),
            compressedFile
          );
          // Generate the cloud URL for the document
          // @ts-ignore
          finalImageUrl = `${import.meta.env.VITE_APPWRITE_ENDPOINT}/storage/buckets/${BUCKET_ID}/files/${uploadedFile.$id}/view?project=${import.meta.env.VITE_APPWRITE_PROJECT_ID}`;
          console.log("Image uploaded to Appwrite Storage:", finalImageUrl);
        } catch (uploadError: any) {
          console.error("Failed to upload image to Storage:", uploadError);
          alert(`Failed to upload image: ${uploadError?.message || JSON.stringify(uploadError)}`);
        }
      }

      // Clean up data for appwrite payload (remove undefined, map correctly)
      const payload = {
        title: newIssueData.title,
        description: newIssueData.description,
        category: newIssueData.category,
        image_url: finalImageUrl,
        latitude: newIssueData.latitude,
        longitude: newIssueData.longitude,
        status: newIssueData.status,
        priority: newIssueData.priority,
        trust_score: newIssueData.trust_score,
        is_verified: newIssueData.is_verified,
        user_id: newIssueData.user_id,
        upvotes: newIssueData.upvotes,
        comment_count: newIssueData.comment_count
      };

      // Check if online
      if (!navigator.onLine) {
        const queue = JSON.parse(localStorage.getItem('CIVICGRAM_PENDING_REPORTS') || '[]');
        queue.push({
          id: Date.now(),
          payload: {
            ...newIssueData,
            image_url: finalImageUrl || 'offline_pending',
            created_at: new Date().toISOString()
          }
        });
        localStorage.setItem('CIVICGRAM_PENDING_REPORTS', JSON.stringify(queue));
        
        const newNotif = {
          id: Date.now(),
          title: 'Offline Mode',
          message: 'Report saved locally. It will upload automatically when you are back online.',
          type: 'warning',
          timestamp: new Date()
        };
        setNotifications(prev => [newNotif, ...prev]);
        setView('FEED');
        return;
      }

      await databases.createDocument(
        DATABASE_ID,
        COLLECTION_ID,
        'unique()', // Appwrite auto ID
        payload
      );

      // Refresh list to get real ID and latest data
      await fetchIssues();
      setView('FEED');
    } catch (error) {
      console.error("Failed to create issue in Appwrite", error);
      alert("Failed to create issue. Have you configured Appwrite correctly?");
      setLoading(false);
    }
  };

  if (!user && !loading) {
    return <LoginView onLogin={checkUserSession} onAdminLogin={checkUserSession} />;
  }

  // Admin pending approval screen
  if (adminPending && !loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 max-w-md text-center shadow-xl">
          <div className="w-16 h-16 bg-yellow-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Clock size={32} className="text-yellow-600" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Request Sent</h2>
          <p className="text-gray-500 text-sm mb-6">Your request has been sent! Please wait until the super admin approves it. Once approved, you can come back and login again to access the dashboard.</p>
          <button onClick={handleLogout} className="bg-gray-900 text-white px-6 py-3 rounded-2xl font-bold text-sm hover:bg-gray-800 transition-all">Go Back and Login Again</button>
        </div>
      </div>
    );
  }

  // Admin mode — show admin dashboard
  if (isAdminMode && user) {
    return <AdminDashboardView issues={issues} user={user} onStatusUpdate={handleStatusUpdate} onAssignMunicipality={handleAssignMunicipality} onLogout={handleLogout} />;
  }

  return (
    <div className="min-h-screen bg-white font-sans text-gray-900">
      <Navbar activeView={view} setView={setView} />

      {/* Offline Status Bar */}
      {isOffline && (
        <div className="fixed top-0 left-0 right-0 z-[3000] bg-red-600 text-white py-1 px-4 text-center text-[10px] font-bold tracking-widest uppercase flex items-center justify-center gap-2">
          <WifiOff size={12} />
          Offline Mode - Reports will be queued
        </div>
      )}

      {/* Notification Toasts */}
      <div className="fixed top-16 right-4 left-4 md:left-auto md:w-80 z-[2500] space-y-2">
        <AnimatePresence>
          {notifications.map(n => (
            <motion.div
              key={n.id}
              initial={{ x: 100, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className={cn(
                "p-4 rounded-2xl shadow-xl border flex gap-3 cursor-pointer",
                n.type === 'success' ? "bg-green-50 border-green-100" :
                n.type === 'warning' ? "bg-yellow-50 border-yellow-100" :
                "bg-blue-50 border-blue-100"
              )}
              onClick={() => setNotifications(prev => prev.filter(nn => nn.id !== n.id))}
            >
              <div className={cn(
                "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                n.type === 'success' ? "bg-green-200 text-green-700" :
                n.type === 'warning' ? "bg-yellow-200 text-yellow-700" :
                "bg-blue-200 text-blue-700"
              )}>
                {n.type === 'success' ? <CheckCircle2 size={24} /> : 
                 n.type === 'warning' ? <AlertTriangle size={24} /> : 
                 <Bell size={24} />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-sm text-gray-900">{n.title}</p>
                <p className="text-xs text-gray-600 truncate">{n.message}</p>
              </div>
              <button 
                onClick={(e) => { e.stopPropagation(); setNotifications(prev => prev.filter(nn => nn.id !== n.id)); }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X size={16} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <main className="pb-4">
        {loading ? (
          <div className="h-screen flex items-center justify-center">
            <div className="w-12 h-12 border-4 border-teal-200 border-t-teal-600 rounded-full animate-spin" />
          </div>
        ) : (
          <AnimatePresence>
            {selectedProfileUser ? (
              <ProfileView
                key="public-profile"
                issues={issues}
                onUpvote={handleUpvote}
                user={user}
                onProfileClick={handleProfileClick}
                isPublic={true}
                targetUser={{ name: selectedProfileUser }}
              />
            ) : (
              <>
                {view === 'FEED' && <FeedView key="feed" issues={issues} onUpvote={handleUpvote} user={user} onProfileClick={handleProfileClick} onCommentClick={setActiveCommentsIssueId} userLocation={userLocation} />}
                {view === 'MAP' && <HeatMapView key="map" issues={issues} onProfileClick={handleProfileClick} userLocation={userLocation} />}
                {view === 'CREATE' && <CreateView key="create" onIssueCreated={handleIssueCreated} user={user} initialLocation={userLocation} />}
                {view === 'PROFILE' && <ProfileView key="profile" issues={issues} onUpvote={handleUpvote} user={user} onLogout={handleLogout} onDeleteIssue={handleDeleteIssue} onProfileClick={handleProfileClick} onCommentClick={setActiveCommentsIssueId} />}
              </>
            )}
          </AnimatePresence>
        )}
      </main>

      <AnimatePresence>
        {activeCommentsIssueId && (
          <CommentsModal
            issueId={activeCommentsIssueId}
            currentUser={user}
            onClose={() => setActiveCommentsIssueId(null)}
          />
        )}
      </AnimatePresence>

      {/* Global CSS for no-scrollbar */}
      <style dangerouslySetInnerHTML={{
        __html: `
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}} />
    </div>
  );
}

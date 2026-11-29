import React, { useEffect, useState } from 'react';
import { useSneha } from '../../context/SnehaContext';
import { CognitiveActivityType } from '../../types/sneha';
import { TRANSLATIONS } from '../../data/regionalTranslations';
import { getActivityTranslations } from '../../data/activityTranslations';
import { voiceService } from '../../services/voiceService';
import { voiceCommandService } from '../../services/voiceCommandService';
import { activitySelector } from '../../services/activityEngine/ActivitySelector';
import { engagementCollector } from '../../services/activityEngine/EngagementCollector';
import { PhotoRecall } from './PhotoRecall';
import { ObjectRecognition } from './ObjectRecognition';
import { PatternSequence } from './PatternSequence';
import { StoryRecall } from './StoryRecall';
import { RoutineRecall } from './RoutineRecall';
import { 
  Camera, 
  Search, 
  ListOrdered, 
  BookOpen, 
  Clock, 
  ArrowLeft, 
  Sparkles, 
  Volume2,
  Play
} from 'lucide-react';

interface ActivityCardMeta {
  type: CognitiveActivityType;
  badgeIndex: number;
  title: string;
  desc: string;
  icon: React.ReactNode;
  domain: string;
  badgeColor: string;
  borderColor: string;
  hoverBorder: string;
}

export const CognitiveEngine: React.FC = () => {
  const { 
    currentActivity, 
    setCurrentActivity, 
    activityDifficulty, 
    profile, 
    adaptations,
    sessionContext,
    personalMemories,
    demoDay
  } = useSneha();

  const [recommendedActivity, setRecommendedActivity] = useState<CognitiveActivityType>('photo_recall');
  const [recommendationReason, setRecommendationReason] = useState<string>('');

  const loc = getActivityTranslations(profile.primaryLanguage);

  const activities: ActivityCardMeta[] = [
    {
      type: 'photo_recall',
      badgeIndex: 1,
      title: loc.hub.cards.photo_recall.title,
      desc: loc.hub.cards.photo_recall.desc,
      icon: <Camera className="w-8 h-8 text-red-600" />,
      domain: loc.hub.cards.photo_recall.domain,
      badgeColor: 'bg-red-50 text-red-800 border-red-200',
      borderColor: 'border-red-200',
      hoverBorder: 'hover:border-red-500'
    },
    {
      type: 'story_recall',
      badgeIndex: 2,
      title: loc.hub.cards.story_recall.title,
      desc: loc.hub.cards.story_recall.desc,
      icon: <BookOpen className="w-8 h-8 text-emerald-600" />,
      domain: loc.hub.cards.story_recall.domain,
      badgeColor: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      borderColor: 'border-emerald-200',
      hoverBorder: 'hover:border-emerald-500'
    },
    {
      type: 'routine_recall',
      badgeIndex: 3,
      title: loc.hub.cards.routine_recall.title,
      desc: loc.hub.cards.routine_recall.desc,
      icon: <Clock className="w-8 h-8 text-amber-600" />,
      domain: loc.hub.cards.routine_recall.domain,
      badgeColor: 'bg-amber-50 text-amber-800 border-amber-200',
      borderColor: 'border-amber-200',
      hoverBorder: 'hover:border-amber-500'
    },
    {
      type: 'object_recognition',
      badgeIndex: 4,
      title: loc.hub.cards.object_recognition.title,
      desc: loc.hub.cards.object_recognition.desc,
      icon: <Search className="w-8 h-8 text-blue-600" />,
      domain: loc.hub.cards.object_recognition.domain,
      badgeColor: 'bg-blue-50 text-blue-800 border-blue-200',
      borderColor: 'border-blue-200',
      hoverBorder: 'hover:border-blue-500'
    },
    {
      type: 'pattern_sequence',
      badgeIndex: 5,
      title: loc.hub.cards.pattern_sequence.title,
      desc: loc.hub.cards.pattern_sequence.desc,
      icon: <ListOrdered className="w-8 h-8 text-purple-600" />,
      domain: loc.hub.cards.pattern_sequence.domain,
      badgeColor: 'bg-purple-50 text-purple-800 border-purple-200',
      borderColor: 'border-purple-200',
      hoverBorder: 'hover:border-purple-500'
    }
  ];

  // Run transparent rule-based selector for "Today's Recommended Activity"
  useEffect(() => {
    const stats = engagementCollector.getEngagementStatsByActivity();
    const result = activitySelector.selectNextActivity(
      {
        patientProfile: {
          id: profile.id,
          interests: profile.interests || [],
          primaryLanguage: profile.primaryLanguage,
          routineCount: profile.routine?.length || 0,
          familyCount: profile.familyMembers?.length || 0
        },
        previousPerformance: {
          photo_recall: { averageAccuracy: stats.photo_recall.avgAccuracy, averageLatencyMs: stats.photo_recall.avgLatency, recentAttempts: stats.photo_recall.count },
          story_recall: { averageAccuracy: stats.story_recall.avgAccuracy, averageLatencyMs: stats.story_recall.avgLatency, recentAttempts: stats.story_recall.count },
          routine_recall: { averageAccuracy: stats.routine_recall.avgAccuracy, averageLatencyMs: stats.routine_recall.avgLatency, recentAttempts: stats.routine_recall.count },
          object_recognition: { averageAccuracy: stats.object_recognition.avgAccuracy, averageLatencyMs: stats.object_recognition.avgLatency, recentAttempts: stats.object_recognition.count },
          pattern_sequence: { averageAccuracy: stats.pattern_sequence.avgAccuracy, averageLatencyMs: stats.pattern_sequence.avgLatency, recentAttempts: stats.pattern_sequence.count }
        },
        previousEngagement: {
          photo_recall: stats.photo_recall.engagementScore,
          story_recall: stats.story_recall.engagementScore,
          routine_recall: stats.routine_recall.engagementScore,
          object_recognition: stats.object_recognition.engagementScore,
          pattern_sequence: stats.pattern_sequence.engagementScore
        },
        currentConversationTopic: sessionContext ? sessionContext.context_value : undefined,
        activityHistory: engagementCollector.getRecentResults(10)
      },
      activityDifficulty
    );

    setRecommendedActivity(result.selectedActivity);
    setRecommendationReason(result.selectionReason);
  }, [profile, activityDifficulty]);

  // Voice handler for the hub in selected language
  useEffect(() => {
    if (!currentActivity) {
      const prompt = loc.hub.voiceWelcome;
      voiceCommandService.registerScreenOptions([
        {
          label: loc.hub.cards.photo_recall.title,
          badgeIndex: 1,
          keywords: ['photo', 'photos', 'ছবি', 'ফটো', 'तस्वीर', 'फोटो', 'thlalak', 'one', '১', '१', 'khat'],
          action: () => setCurrentActivity('photo_recall')
        },
        {
          label: loc.hub.cards.story_recall.title,
          badgeIndex: 2,
          keywords: ['story', 'stories', 'সাধু', 'গল্প', 'कहानी', 'कथा', 'thawnthu', 'two', '২', '२', 'hnih'],
          action: () => setCurrentActivity('story_recall')
        },
        {
          label: loc.hub.cards.routine_recall.title,
          badgeIndex: 3,
          keywords: ['routine', 'rhythm', 'নিয়ম', 'অভ্যাস', 'दिनचर्या', 'आदत', 'nunphung', 'three', '৩', '३', 'thum'],
          action: () => setCurrentActivity('routine_recall')
        },
        {
          label: loc.hub.cards.object_recognition.title,
          badgeIndex: 4,
          keywords: ['object', 'items', 'বস্তু', 'वस्तु', 'चीज', 'thil', 'four', '৪', '४', 'li'],
          action: () => setCurrentActivity('object_recognition')
        },
        {
          label: loc.hub.cards.pattern_sequence.title,
          badgeIndex: 5,
          keywords: ['pattern', 'sequence', 'আৰ্হি', 'ক্ৰম', 'पैटर्न', 'क्रम', 'inchhawn', 'five', '৫', '५', 'nga'],
          action: () => setCurrentActivity('pattern_sequence')
        }
      ], prompt);

      const timer = setTimeout(() => {
        voiceService.speak(prompt, profile.primaryLanguage, profile.voiceSpeed);
      }, 450);

      return () => {
        clearTimeout(timer);
        voiceCommandService.clearScreenOptions();
      };
    }
  }, [currentActivity, profile.primaryLanguage]);

  // If an activity is active, render it directly
  if (currentActivity) {
    const backBtnText = profile.primaryLanguage === 'as' 
      ? "আজিৰ খেললৈ ঘূৰি যাওক (কওক \"ঘূৰি যাওক\")"
      : profile.primaryLanguage === 'hi'
      ? "आज की गतिविधियों पर वापस जाएं (बोलें \"वापस\")"
      : profile.primaryLanguage === 'lus'
      ? "Intihhlimna dangah kir leh rawh"
      : "Today's Activities (Say \"Back\")";

    return (
      <div className="py-2 animate-in fade-in">
        <div className="max-w-3xl mx-auto mb-4 flex items-center justify-between">
          <button
            onClick={() => setCurrentActivity(null)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-white/90 hover:bg-white text-slate-800 font-extrabold text-sm border-2 border-slate-300 shadow-md transition active:scale-95 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{backBtnText}</span>
          </button>
        </div>

        {currentActivity === 'photo_recall' && <PhotoRecall onFinish={() => setCurrentActivity(null)} />}
        {currentActivity === 'story_recall' && <StoryRecall onFinish={() => setCurrentActivity(null)} />}
        {currentActivity === 'routine_recall' && <RoutineRecall onFinish={() => setCurrentActivity(null)} />}
        {currentActivity === 'object_recognition' && <ObjectRecognition onFinish={() => setCurrentActivity(null)} />}
        {currentActivity === 'pattern_sequence' && <PatternSequence onFinish={() => setCurrentActivity(null)} />}
      </div>
    );
  }

  const recommendedMeta = activities.find(a => a.type === recommendedActivity) || activities[0];

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in">
      {/* Friendly Non-Clinical Header */}
      <div className="bg-white/95 backdrop-blur-xl border border-white/40 rounded-3xl p-6 sm:p-8 shadow-xl text-slate-900 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center font-black shadow-md">
              ✨
            </span>
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                {loc.hub.headerTitle}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 font-medium">
                {loc.hub.headerSubtitle}
              </p>
            </div>
          </div>
        </div>

        {/* Highlighted Today's Recommendation Banner */}
        <div 
          onClick={() => setCurrentActivity(recommendedMeta.type)}
          className="w-full md:w-auto p-4 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-lg cursor-pointer hover:brightness-105 transition active:scale-95 flex items-center gap-4"
        >
          <div>
            <span className="text-[11px] font-black uppercase tracking-wider bg-white/20 px-2.5 py-0.5 rounded-full">
              ⭐ {loc.hub.recommendedBadge}
            </span>
            <p className="text-lg font-black mt-1">
              {recommendedMeta.title}
            </p>
            <p className="text-xs text-amber-100 line-clamp-1 max-w-xs font-medium">
              {recommendationReason || loc.hub.whyRecommendedLabel}
            </p>
          </div>
          <div className="w-10 h-10 rounded-full bg-white text-amber-600 flex items-center justify-center shadow-md flex-shrink-0">
            <Play className="w-5 h-5 fill-current ml-0.5" />
          </div>
        </div>
      </div>

      {/* Grid of the 5 Activities */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {activities.map((act) => {
          return (
            <div
              key={act.type}
              onClick={() => setCurrentActivity(act.type)}
              className={`p-6 rounded-3xl bg-white/95 backdrop-blur-xl border-3 ${act.borderColor} ${act.hoverBorder} shadow-lg hover:shadow-2xl transition-all duration-300 flex flex-col justify-between group cursor-pointer active:scale-98`}
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-2xl bg-slate-100 group-hover:scale-105 transition flex items-center justify-center font-black text-lg shadow-inner">
                      {act.badgeIndex}
                    </span>
                    <div className="p-2.5 rounded-2xl bg-slate-50">
                      {act.icon}
                    </div>
                  </div>
                  <span className="text-xs font-extrabold text-slate-500 bg-slate-100 px-3 py-1 rounded-full">
                    {act.domain}
                  </span>
                </div>

                <h3 className="text-xl sm:text-2xl font-black text-slate-900 group-hover:text-amber-900 transition">
                  {act.title}
                </h3>
                <p className="text-sm text-slate-600 mt-2 font-medium leading-relaxed">
                  {act.desc}
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between font-black text-sm text-amber-900">
                <span className="bg-amber-50 px-3 py-1 rounded-xl text-xs">
                  {profile.primaryLanguage === 'as'
                    ? `কওক নম্বৰ ${act.badgeIndex}`
                    : profile.primaryLanguage === 'hi'
                    ? `बोलें विकल्प ${act.badgeIndex}`
                    : profile.primaryLanguage === 'lus'
                    ? `Sawi rawh ${act.badgeIndex}`
                    : `Say "Option ${act.badgeIndex}"`}
                </span>
                <span className="group-hover:translate-x-1 transition font-extrabold">
                  {profile.primaryLanguage === 'as'
                    ? 'আৰম্ভ কৰক →'
                    : profile.primaryLanguage === 'hi'
                    ? 'शुरू करें →'
                    : profile.primaryLanguage === 'lus'
                    ? 'Tan rawh →'
                    : 'Begin →'}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

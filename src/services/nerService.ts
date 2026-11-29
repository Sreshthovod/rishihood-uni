import { MemoryItem, MemoryType, SupportedLanguage } from '../types/sneha';
import { COMPANION_LANGUAGE_PACKS } from '../data/regionalTranslations';

export interface ExtractedEntity {
  text: string;
  type: MemoryType;
  confidence: number;
  normalizedValue: string;
  contextPrompt?: string;
}

export class OfflineNERService {
  private relations = [
    { regex: /\b(daughter|beti|puthri|magal|kuthuru|meye|guddi|priya|பிரியா|प्रिया)\b/i, normalized: 'Daughter Priya', type: 'person' as MemoryType },
    { regex: /\b(grandson|pota|dohita|peran|manavadu|nati|chintu|aarav|ஆரவ்|आरव)\b/i, normalized: 'Grandson Aarav', type: 'person' as MemoryType },
    { regex: /\b(brother|bhai|babloo|suresh|தம்பி|அண்ணன்|सुरेश)\b/i, normalized: 'Brother Suresh', type: 'person' as MemoryType },
    { regex: /\b(wife|patni|gayatri|மனைவி|गायत्री)\b/i, normalized: 'Beloved Wife Gayatri', type: 'person' as MemoryType },
    { regex: /\b(son|beta|puthran|makan|koduku|chele)\b/i, normalized: 'Son', type: 'person' as MemoryType },
    { regex: /\b(friend|mitra|dost|gupta|gupta ji)\b/i, normalized: 'Neighbor Mr. Gupta', type: 'person' as MemoryType }
  ];

  private places = [
    { regex: /\b(varanasi|kashi|banaras|ghat|dashashwamedh|ganga|वाराणसी|கங்கை)\b/i, normalized: 'Varanasi Ancestral Ghats', type: 'place' as MemoryType },
    { regex: /\b(pune|maharashtra|पुणे|பூனே)\b/i, normalized: 'Pune (Daughter Residence)', type: 'place' as MemoryType },
    { regex: /\b(lucknow|लखनऊ)\b/i, normalized: 'Lucknow (Wedding City)', type: 'place' as MemoryType },
    { regex: /\b(garden|balcony|terrace|veranda|bagicha|thottam|தோட்டம்|बगीचा)\b/i, normalized: 'Home Garden / Veranda', type: 'place' as MemoryType },
    { regex: /\b(temple|mandir|kovil|gudi|মন্দির|मंदिर|கோவில்)\b/i, normalized: 'Local Temple', type: 'place' as MemoryType }
  ];

  private foods = [
    { regex: /\b(chai|tea|masala chai|ginger tea|adrak chai|kaapi|coffee|தேநீர்|चाय|ಕಾಫಿ)\b/i, normalized: 'Ginger Cardamom Chai', type: 'food' as MemoryType },
    { regex: /\b(halwa|moong dal halwa|peda|mithai|sweets|हलवा|मिठाई)\b/i, normalized: 'Moong Dal Halwa & Pedas', type: 'food' as MemoryType },
    { regex: /\b(khichdi|ghee|rice|roti|খিচুড়ি|खिचड़ी)\b/i, normalized: 'Warm Khichdi with Pure Ghee', type: 'food' as MemoryType },
    { regex: /\b(chaat|tamatar chaat|samosa|चाट|समोसा)\b/i, normalized: 'Banarasi Tamatar Chaat', type: 'food' as MemoryType }
  ];

  private festivalsAndMusic = [
    { regex: /\b(diwali|deepavali|lights|diyas|दिवाली|தீபாவளி)\b/i, normalized: 'Diwali Festival', type: 'event' as MemoryType },
    { regex: /\b(holi|colors|होली)\b/i, normalized: 'Holi Celebrations', type: 'event' as MemoryType },
    { regex: /\b(sankranti|kite|pongal|ಸಂಕ್ರಾಂತಿ|பொங்கல்)\b/i, normalized: 'Makar Sankranti Kite Flying', type: 'event' as MemoryType },
    { regex: /\b(raga|bhimsen|todi|bhairav|subbulakshmi|suprabhatam|rafi|lata|radio|गाना|பாடல்|ಸಂಗೀತ)\b/i, normalized: 'Classical Indian Ragas & AIR Radio', type: 'music' as MemoryType }
  ];

  private routines = [
    { regex: /\b(walk|walking|morning walk|tahlna|நடப்பது|നടത്തം|ನಡಿಗೆ)\b/i, normalized: 'Morning Garden Walk', type: 'routine' as MemoryType },
    { regex: /\b(medicine|tablet|pill|dawa|bp tablet|மருந்து|మందు|दवाई)\b/i, normalized: 'Taking Prescribed Medicine', type: 'health' as MemoryType },
    { regex: /\b(tulsi|watering|plants|துளசி|तुलसी|തുളസി)\b/i, normalized: 'Balcony Tulsi Care', type: 'routine' as MemoryType },
    { regex: /\b(puja|prayer|aarti|bhajan|chanting|பூஜை|पूजा|പ്രാർത്ഥന)\b/i, normalized: 'Morning & Evening Prayer', type: 'routine' as MemoryType }
  ];

  /**
   * Extract all structured entities from raw natural speech or text offline
   */
  public extractEntities(utterance: string): ExtractedEntity[] {
    const results: ExtractedEntity[] = [];
    const allRuleSets = [
      ...this.relations,
      ...this.places,
      ...this.foods,
      ...this.festivalsAndMusic,
      ...this.routines
    ];

    for (const rule of allRuleSets) {
      const match = utterance.match(rule.regex);
      if (match) {
        if (!results.some(r => r.normalizedValue === rule.normalized)) {
          results.push({
            text: match[0],
            type: rule.type,
            confidence: 0.94,
            normalizedValue: rule.normalized,
            contextPrompt: `Patient mentioned: "${match[0]}" in context of ${rule.normalized}`
          });
        }
      }
    }

    return results;
  }

  public createMemoryItemFromEntity(entity: ExtractedEntity, userQuote: string): MemoryItem {
    return {
      id: `mem-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      type: entity.type,
      title: entity.normalizedValue,
      description: `Mentioned during natural conversation: "${userQuote.trim()}"`,
      tags: [entity.type, entity.text.toLowerCase()],
      timestamp: new Date().toISOString().split('T')[0],
      confidenceScore: entity.confidence,
      extractedVia: 'voice_conversation'
    };
  }

  /**
   * Generates natural conversational responses localized to the patient's chosen language
   */
  public generateSnehaCompanionResponse(
    utterance: string, 
    patientName: string, 
    honorific: string,
    lang: SupportedLanguage = 'en'
  ): {
    reply: string;
    detectedEntities: ExtractedEntity[];
  } {
    const detected = this.extractEntities(utterance);
    const langPack = COMPANION_LANGUAGE_PACKS[lang] || COMPANION_LANGUAGE_PACKS.en;

    if (detected.some(e => e.normalizedValue.includes('Priya') || e.normalizedValue.includes('Daughter'))) {
      return {
        reply: langPack.priyaReply,
        detectedEntities: detected
      };
    }

    if (detected.some(e => e.normalizedValue.includes('Aarav') || e.normalizedValue.includes('Grandson'))) {
      return {
        reply: langPack.aaravReply,
        detectedEntities: detected
      };
    }

    if (detected.some(e => e.normalizedValue.includes('Varanasi') || e.normalizedValue.includes('Ghat'))) {
      return {
        reply: langPack.varanasiReply,
        detectedEntities: detected
      };
    }

    if (detected.some(e => e.normalizedValue.includes('Chai') || e.normalizedValue.includes('Coffee'))) {
      return {
        reply: langPack.chaiReply,
        detectedEntities: detected
      };
    }

    if (detected.some(e => e.normalizedValue.includes('Tulsi') || e.normalizedValue.includes('Garden'))) {
      return {
        reply: langPack.tulsiReply,
        detectedEntities: detected
      };
    }

    if (detected.some(e => e.normalizedValue.includes('Medicine') || e.normalizedValue.includes('Tablet'))) {
      return {
        reply: langPack.medicineReply,
        detectedEntities: detected
      };
    }

    // Default affectionate elderly-companion response from the regional language pack
    const genericReplies = langPack.genericReplies;
    const reply = genericReplies[Math.floor(Math.random() * genericReplies.length)];
    return {
      reply,
      detectedEntities: detected
    };
  }
}

export const nerService = new OfflineNERService();

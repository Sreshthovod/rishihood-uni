import 'dart:async';
import 'package:flutter/material.dart';

void main() {
  runApp(const SnehaApp());
}

class SnehaApp extends StatelessWidget {
  const SnehaApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'SNEHA Cognitive Care',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFF1B4965),
          primary: const Color(0xFF1B4965),
          secondary: const Color(0xFFE09F3E),
        ),
        fontFamily: 'Roboto',
      ),
      home: const CaregiverSetupScreen(),
    );
  }
}

// ──────────────────────────────────────────
// 1. CAREGIVER SETUP SCREEN (GATEWAY)
// ──────────────────────────────────────────
class CaregiverSetupScreen extends StatefulWidget {
  const CaregiverSetupScreen({super.key});

  @override
  State<CaregiverSetupScreen> createState() => _CaregiverSetupScreenState();
}

class _CaregiverSetupScreenState extends State<CaregiverSetupScreen> {
  String _seniorName = 'Bhaben Chandra Baruah';
  String _honorific = 'Deuta';
  String _language = 'Assamese';
  String _theme = 'Assam (Tea Gardens & Brahmaputra)';
  int _sessionDurationSeconds = 60; // 30 or 60
  double _voiceSpeed = 0.95;

  final List<String> _languages = ['Assamese', 'Hindi', 'Mizo', 'English'];
  final List<String> _themes = [
    'Assam (Tea Gardens & Brahmaputra)',
    'Banaras (Ghats & Morning Aarti)',
    'Mizoram (Blue Mountains & Cheraw)',
    'Bengal (Victoria & Howrah Rivers)',
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF6F8FA),
      appBar: AppBar(
        backgroundColor: const Color(0xFF1B4965),
        elevation: 2,
        title: const Row(
          children: [
            Icon(Icons.shield_outlined, color: Colors.white, size: 22),
            SizedBox(width: 8),
            Text(
              'SNEHA Caregiver Portal',
              style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 18),
            ),
          ],
        ),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // Welcome Header Card
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [Color(0xFF1B4965), Color(0xFF2A6F97)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(24),
                boxShadow: const [
                  BoxShadow(color: Colors.black12, blurRadius: 10, offset: Offset(0, 4)),
                ],
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: Colors.white24,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: const Text(
                      'GUARDIAN SETUP GATEWAY',
                      style: TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.bold),
                    ),
                  ),
                  const SizedBox(height: 10),
                  const Text(
                    'Configure Senior Care Session',
                    style: TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w900),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Select primary preferences for $_honorific. The session contains 2 parts: conversational check-in and image-based memory recall.',
                    style: const TextStyle(color: Colors.white70, fontSize: 13, height: 1.4),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),

            // Senior Details Card
            _buildSectionCard(
              title: 'Senior Identity & Honorific',
              icon: Icons.person_outline,
              child: Column(
                children: [
                  TextFormField(
                    initialValue: _seniorName,
                    decoration: InputDecoration(
                      labelText: 'Senior Full Name',
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(16)),
                      prefixIcon: const Icon(Icons.badge_outlined),
                    ),
                    onChanged: (val) => setState(() => _seniorName = val),
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    initialValue: _honorific,
                    decoration: InputDecoration(
                      labelText: 'Affectionate Honorific (e.g. Deuta, Dadu, Maa)',
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(16)),
                      prefixIcon: const Icon(Icons.favorite_border),
                    ),
                    onChanged: (val) => setState(() => _honorific = val),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),

            // Heart Language & Theme Card
            _buildSectionCard(
              title: 'Heart Language & Cultural Ambiance',
              icon: Icons.language,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  DropdownButtonFormField<String>(
                    value: _language,
                    decoration: InputDecoration(
                      labelText: 'Spoken Heart Language',
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(16)),
                    ),
                    items: _languages.map((l) => DropdownMenuItem(value: l, child: Text(l))).toList(),
                    onChanged: (val) => setState(() => _language = val!),
                  ),
                  const SizedBox(height: 12),
                  DropdownButtonFormField<String>(
                    value: _theme,
                    decoration: InputDecoration(
                      labelText: 'Homeland Regional Theme',
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(16)),
                    ),
                    items: _themes.map((t) => DropdownMenuItem(value: t, child: Text(t, overflow: TextOverflow.ellipsis))).toList(),
                    onChanged: (val) => setState(() => _theme = val!),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),

            // Session Duration Selector (30s and 1m)
            _buildSectionCard(
              title: 'Session Duration (Timing)',
              icon: Icons.timer_outlined,
              child: Row(
                children: [
                  Expanded(
                    child: _buildDurationOption(
                      title: '⚡ 30 Seconds',
                      subtitle: 'Quick gentle check-in & recall',
                      seconds: 30,
                      isSelected: _sessionDurationSeconds == 30,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _buildDurationOption(
                      title: '🌟 1 Minute',
                      subtitle: 'Full 2-part conversation & recall',
                      seconds: 60,
                      isSelected: _sessionDurationSeconds == 60,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),

            // SNEHA Speaking Pace Slider
            _buildSectionCard(
              title: 'SNEHA Speaking Pace',
              icon: Icons.volume_up_outlined,
              child: Column(
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text('Gentle & Slow (0.75x)', style: TextStyle(fontSize: 11, color: Colors.grey)),
                      Text('${_voiceSpeed.toStringAsFixed(2)}x Pace', style: const TextStyle(fontWeight: FontWeight.bold, color: Color(0xFF1B4965))),
                      const Text('Brisk (1.15x)', style: TextStyle(fontSize: 11, color: Colors.grey)),
                    ],
                  ),
                  Slider(
                    value: _voiceSpeed,
                    min: 0.75,
                    max: 1.15,
                    divisions: 8,
                    activeColor: const Color(0xFF1B4965),
                    onChanged: (val) => setState(() => _voiceSpeed = val),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 24),

            // Primary Launch Action
            ElevatedButton.icon(
              onPressed: () {
                Navigator.of(context).push(
                  MaterialPageRoute(
                    builder: (context) => PatientSessionScreen(
                      seniorName: _seniorName,
                      honorific: _honorific,
                      language: _language,
                      theme: _theme,
                      durationSeconds: _sessionDurationSeconds,
                      voiceSpeed: _voiceSpeed,
                    ),
                  ),
                );
              },
              icon: const Icon(Icons.play_arrow_rounded, color: Colors.white, size: 28),
              label: Text(
                '✨ Launch SNEHA for $_honorific',
                style: const TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.bold),
              ),
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFFE09F3E),
                padding: const EdgeInsets.symmetric(vertical: 16),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
                elevation: 4,
              ),
            ),
            const SizedBox(height: 20),
          ],
        ),
      ),
    );
  }

  Widget _buildSectionCard({required String title, required IconData icon, required Widget child}) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: Colors.black.withOpacity(0.08)),
        boxShadow: const [BoxShadow(color: Colors.black12, blurRadius: 6, offset: Offset(0, 2))],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, color: const Color(0xFF1B4965), size: 20),
              const SizedBox(width: 8),
              Text(
                title,
                style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15, color: Color(0xFF1B4965)),
              ),
            ],
          ),
          const SizedBox(height: 14),
          child,
        ],
      ),
    );
  }

  Widget _buildDurationOption({required String title, required String subtitle, required int seconds, required bool isSelected}) {
    return InkWell(
      onTap: () => setState(() => _sessionDurationSeconds = seconds),
      borderRadius: BorderRadius.circular(16),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: isSelected ? const Color(0xFF1B4965) : Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: isSelected ? const Color(0xFF1B4965) : Colors.grey.shade300,
            width: isSelected ? 2 : 1,
          ),
          boxShadow: isSelected
              ? [BoxShadow(color: const Color(0xFF1B4965).withOpacity(0.3), blurRadius: 8, offset: const Offset(0, 3))]
              : null,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              title,
              style: TextStyle(
                fontWeight: FontWeight.bold,
                fontSize: 14,
                color: isSelected ? Colors.white : Colors.black87,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              subtitle,
              style: TextStyle(
                fontSize: 10,
                color: isSelected ? Colors.white70 : Colors.black54,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// ──────────────────────────────────────────
// 2. PATIENT SESSION SCREEN (CLEAN, 2-PART SESSION)
// ──────────────────────────────────────────
class PatientSessionScreen extends StatefulWidget {
  final String seniorName;
  final String honorific;
  final String language;
  final String theme;
  final int durationSeconds;
  final double voiceSpeed;

  const PatientSessionScreen({
    super.key,
    required this.seniorName,
    required this.honorific,
    required this.language,
    required this.theme,
    required this.durationSeconds,
    required this.voiceSpeed,
  });

  @override
  State<PatientSessionScreen> createState() => _PatientSessionScreenState();
}

class _PatientSessionScreenState extends State<PatientSessionScreen> with SingleTickerProviderStateMixin {
  late int _timeLeft;
  Timer? _countdownTimer;
  int _sessionPart = 1; // 1: Chat Question, 2: Image Recall
  bool _isListening = false;
  bool _isSpeaking = true;
  String _liveTranscript = '';
  String _feedbackText = '';
  bool _isCompleted = false;

  late AnimationController _pulseController;

  // Question & Image data
  final String _chatQuestion = 'Did you enjoy your warm morning tea today, and how is the weather outside?';
  final String _imageTitle = 'Traditional Tea Cup & Kettle';
  final String _imagePrompt = 'Look at this warm picture! What familiar item is this, and how do you like your morning tea?';
  final String _sampleImageUrl = 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=800&q=80';

  @override
  void initState() {
    super.initState();
    _timeLeft = widget.durationSeconds;
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 2),
    )..repeat(reverse: true);

    _startCountdown();

    // Initial speaking simulation
    Future.delayed(const Duration(seconds: 3), () {
      if (mounted && !_isCompleted) {
        setState(() {
          _isSpeaking = false;
        });
      }
    });
  }

  void _startCountdown() {
    _countdownTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (_timeLeft <= 1) {
        timer.cancel();
        _finishSession();
      } else {
        setState(() {
          _timeLeft--;
          // Automatically switch to Part 2 halfway through
          if (_timeLeft == widget.durationSeconds ~/ 2 && _sessionPart == 1) {
            _sessionPart = 2;
            _liveTranscript = '';
            _feedbackText = '';
            _isSpeaking = true;
            Future.delayed(const Duration(seconds: 3), () {
              if (mounted) setState(() => _isSpeaking = false);
            });
          }
        });
      }
    });
  }

  void _finishSession() {
    setState(() {
      _timeLeft = 0;
      _isCompleted = true;
      _isSpeaking = false;
      _isListening = false;
    });
  }

  void _handleSoleMicToggle() {
    if (_isCompleted) return;

    setState(() {
      if (_isListening) {
        _isListening = false;
        if (_liveTranscript.isNotEmpty) {
          _feedbackText = _sessionPart == 1
              ? 'Thank you for sharing, ${widget.honorific}! It brings such peaceful energy to the morning.'
              : 'Outstanding recognition, ${widget.honorific}! You identified the morning tea cup so clearly.';
        }
      } else {
        _isListening = true;
        _isSpeaking = false;
        _liveTranscript = _sessionPart == 1 ? 'Yes, the morning tea was very warm and calming...' : 'This is our traditional chai cup and kettle...';
        
        Future.delayed(const Duration(milliseconds: 2400), () {
          if (mounted && _isListening) {
            _handleSoleMicToggle();
          }
        });
      }
    });
  }

  @override
  void dispose() {
    _countdownTimer?.cancel();
    _pulseController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final progress = _timeLeft / widget.durationSeconds;

    return Scaffold(
      backgroundColor: const Color(0xFF0F2027),
      body: SafeArea(
        child: Column(
          children: [
            // ──────────────────────────────────────────
            // TOP HEADER: SENIOR GREETING & CALM TIMER
            // ──────────────────────────────────────────
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
              color: Colors.black38,
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Row(
                    children: [
                      const CircleAvatar(
                        backgroundColor: Color(0xFFE09F3E),
                        radius: 20,
                        child: Icon(Icons.favorite, color: Colors.white, size: 20),
                      ),
                      const SizedBox(width: 12),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Namaste, ${widget.honorific}!',
                            style: const TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.bold),
                          ),
                          Text(
                            _sessionPart == 1 ? 'Part 1: Chat Question' : 'Part 2: Image Recall',
                            style: const TextStyle(color: Color(0xFFE09F3E), fontSize: 11, fontWeight: FontWeight.w600),
                          ),
                        ],
                      ),
                    ],
                  ),

                  // Session Timer Badge
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                    decoration: BoxDecoration(
                      color: Colors.white12,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: Colors.white24),
                    ),
                    child: Row(
                      children: [
                        Icon(
                          Icons.timer_outlined,
                          color: _timeLeft <= 10 ? Colors.redAccent : const Color(0xFFE09F3E),
                          size: 16,
                        ),
                        const SizedBox(width: 6),
                        Text(
                          _isCompleted ? 'Done' : '${_timeLeft}s left',
                          style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 13),
                        ),
                      ],
                    ),
                  ),

                  // Exit to Caregiver
                  IconButton(
                    icon: const Icon(Icons.close, color: Colors.white70),
                    tooltip: 'Return to Caregiver',
                    onPressed: () => Navigator.of(context).pop(),
                  ),
                ],
              ),
            ),

            // Top Progress Bar
            LinearProgressIndicator(
              value: progress,
              backgroundColor: Colors.white10,
              valueColor: AlwaysStoppedAnimation<Color>(
                _timeLeft <= 10 ? Colors.redAccent : const Color(0xFFE09F3E),
              ),
              minHeight: 3,
            ),

            // ──────────────────────────────────────────
            // MAIN BODY: 2-PART SESSION STAGE
            // ──────────────────────────────────────────
            Expanded(
              child: _isCompleted
                  ? _buildCompletionStage()
                  : Padding(
                      padding: const EdgeInsets.all(20),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          // SNEHA Avatar Stage (No duplicate click toggle)
                          Column(
                            children: [
                              AnimatedBuilder(
                                animation: _pulseController,
                                builder: (context, child) {
                                  return Container(
                                    width: 100,
                                    height: 100,
                                    decoration: BoxDecoration(
                                      shape: BoxShape.circle,
                                      gradient: const LinearGradient(
                                        colors: [Color(0xFF1B4965), Color(0xFF2A6F97)],
                                      ),
                                      boxShadow: [
                                        BoxShadow(
                                          color: _isListening
                                              ? Colors.redAccent.withOpacity(0.5)
                                              : _isSpeaking
                                                  ? const Color(0xFFE09F3E).withOpacity(0.5)
                                                  : Colors.white12,
                                          blurRadius: 16 * _pulseController.value + 8,
                                          spreadRadius: 4 * _pulseController.value,
                                        ),
                                      ],
                                      border: Border.all(color: Colors.white, width: 2),
                                    ),
                                    child: Center(
                                      child: Icon(
                                        _isListening
                                            ? Icons.mic
                                            : _isSpeaking
                                                ? Icons.volume_up
                                                : Icons.favorite,
                                        color: Colors.white,
                                        size: 40,
                                      ),
                                    ),
                                  );
                                },
                              ),
                              const SizedBox(height: 8),
                              Text(
                                _isSpeaking
                                    ? '🎙️ SNEHA is speaking...'
                                    : _isListening
                                        ? '👂 Listening to your voice...'
                                        : 'Speak or tap the microphone below',
                                style: TextStyle(
                                  color: _isSpeaking ? const Color(0xFFE09F3E) : Colors.white70,
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ],
                          ),

                          // Dynamic Stage Card: Part 1 Chat vs Part 2 Image
                          _sessionPart == 1 ? _buildPart1Card() : _buildPart2Card(),

                          // SOLE MAJESTIC "PRESS TO TALK" CENTERPIECE BUTTON
                          _buildSoleMicButton(),
                        ],
                      ),
                    ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPart1Card() {
    return Container(
      padding: const EdgeInsets.all(22),
      decoration: BoxDecoration(
        color: Colors.white.withOpacity(0.08),
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: Colors.white24),
      ),
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
              color: const Color(0xFFE09F3E).withOpacity(0.2),
              borderRadius: BorderRadius.circular(12),
            ),
            child: const Text(
              'PART 1 • CONVERSATIONAL VOICE QUESTION',
              style: TextStyle(color: Color(0xFFE09F3E), fontSize: 10, fontWeight: FontWeight.bold),
            ),
          ),
          const SizedBox(height: 14),
          Text(
            '"$_chatQuestion"',
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 18,
              fontWeight: FontWeight.bold,
              height: 1.4,
            ),
          ),
          if (_liveTranscript.isNotEmpty) ...[
            const SizedBox(height: 14),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.white12,
                borderRadius: BorderRadius.circular(16),
              ),
              child: Text(
                'Heard: "$_liveTranscript"',
                style: const TextStyle(color: Colors.white, fontStyle: FontStyle.italic, fontSize: 14),
              ),
            ),
          ],
          if (_feedbackText.isNotEmpty) ...[
            const SizedBox(height: 12),
            Text(
              _feedbackText,
              textAlign: TextAlign.center,
              style: const TextStyle(color: Colors.greenAccent, fontSize: 13, fontWeight: FontWeight.w600),
            ),
          ],
          const SizedBox(height: 14),
          TextButton.icon(
            onPressed: () {
              setState(() {
                _sessionPart = 2;
                _liveTranscript = '';
                _feedbackText = '';
              });
            },
            icon: const Icon(Icons.image_outlined, color: Color(0xFFE09F3E)),
            label: const Text('Next: Part 2 Image Recall →', style: TextStyle(color: Color(0xFFE09F3E))),
          ),
        ],
      ),
    );
  }

  Widget _buildPart2Card() {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white.withOpacity(0.08),
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: Colors.white24),
      ),
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
              color: Colors.purple.withOpacity(0.2),
              borderRadius: BorderRadius.circular(12),
            ),
            child: const Text(
              'PART 2 • IMAGE-BASED RECALL',
              style: TextStyle(color: Colors.purpleAccent, fontSize: 10, fontWeight: FontWeight.bold),
            ),
          ),
          const SizedBox(height: 12),
          ClipRRect(
            borderRadius: BorderRadius.circular(16),
            child: Image.network(
              _sampleImageUrl,
              height: 130,
              width: double.infinity,
              fit: BoxFit.cover,
              errorBuilder: (_, __, ___) => Container(
                height: 130,
                color: Colors.white10,
                child: const Center(child: Icon(Icons.coffee, color: Colors.white54, size: 50)),
              ),
            ),
          ),
          const SizedBox(height: 8),
          Text(
            _imageTitle,
            style: const TextStyle(color: Color(0xFFE09F3E), fontWeight: FontWeight.bold, fontSize: 13),
          ),
          const SizedBox(height: 6),
          Text(
            '"$_imagePrompt"',
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 16,
              fontWeight: FontWeight.bold,
              height: 1.3,
            ),
          ),
          if (_liveTranscript.isNotEmpty) ...[
            const SizedBox(height: 10),
            Text(
              'Identified: "$_liveTranscript"',
              style: const TextStyle(color: Colors.purpleAccent, fontStyle: FontStyle.italic, fontSize: 13),
            ),
          ],
          if (_feedbackText.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(
              _feedbackText,
              textAlign: TextAlign.center,
              style: const TextStyle(color: Colors.greenAccent, fontSize: 13, fontWeight: FontWeight.w600),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildSoleMicButton() {
    return Column(
      children: [
        GestureDetector(
          onTap: _handleSoleMicToggle,
          child: Container(
            width: 90,
            height: 90,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              gradient: LinearGradient(
                colors: _isListening
                    ? [Colors.redAccent, Colors.orangeAccent]
                    : [const Color(0xFFE09F3E), Colors.amber],
              ),
              boxShadow: [
                BoxShadow(
                  color: _isListening ? Colors.redAccent.withOpacity(0.6) : const Color(0xFFE09F3E).withOpacity(0.5),
                  blurRadius: 18,
                  offset: const Offset(0, 6),
                ),
              ],
            ),
            child: Icon(
              _isListening ? Icons.mic : Icons.mic_none,
              color: Colors.white,
              size: 42,
            ),
          ),
        ),
        const SizedBox(height: 8),
        Text(
          _isListening ? 'LISTENING... (TAP TO SEND)' : 'PRESS TO TALK',
          style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 12, letterSpacing: 1),
        ),
      ],
    );
  }

  Widget _buildCompletionStage() {
    return Center(
      child: Container(
        margin: const EdgeInsets.all(24),
        padding: const EdgeInsets.all(24),
        decoration: BoxDecoration(
          color: Colors.white.withOpacity(0.08),
          borderRadius: BorderRadius.circular(28),
          border: Border.all(color: Colors.greenAccent.withOpacity(0.4)),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const CircleAvatar(
              radius: 36,
              backgroundColor: Colors.green,
              child: Icon(Icons.emoji_events_outlined, color: Colors.white, size: 40),
            ),
            const SizedBox(height: 16),
            Text(
              'Outstanding Session, ${widget.honorific}!',
              textAlign: TextAlign.center,
              style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 8),
            const Text(
              'Both parts of your care session were completed beautifully.',
              textAlign: TextAlign.center,
              style: TextStyle(color: Colors.white70, fontSize: 13),
            ),
            const SizedBox(height: 20),
            Row(
              children: [
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(color: Colors.white10, borderRadius: BorderRadius.circular(16)),
                    child: const Column(
                      children: [
                        Icon(Icons.check_circle, color: Colors.amber, size: 20),
                        SizedBox(height: 4),
                        Text('Part 1: Chat', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 12)),
                        Text('100% Fluency', style: TextStyle(color: Colors.white54, fontSize: 10)),
                      ],
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(color: Colors.white10, borderRadius: BorderRadius.circular(16)),
                    child: const Column(
                      children: [
                        Icon(Icons.check_circle, color: Colors.purpleAccent, size: 20),
                        SizedBox(height: 4),
                        Text('Part 2: Image', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 12)),
                        Text('100% Recall', style: TextStyle(color: Colors.white54, fontSize: 10)),
                      ],
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 24),
            ElevatedButton.icon(
              onPressed: () {
                setState(() {
                  _timeLeft = widget.durationSeconds;
                  _sessionPart = 1;
                  _isCompleted = false;
                  _liveTranscript = '';
                  _feedbackText = '';
                  _startCountdown();
                });
              },
              icon: const Icon(Icons.replay),
              label: const Text('Start Another Session'),
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFFE09F3E),
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
              ),
            ),
            const SizedBox(height: 10),
            TextButton(
              onPressed: () => Navigator.of(context).pop(),
              child: const Text('Return to Caregiver Setup', style: TextStyle(color: Colors.white70)),
            ),
          ],
        ),
      ),
    );
  }
}

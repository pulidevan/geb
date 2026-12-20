import 'package:flutter/foundation.dart';

import '../../../../data/repositories/concierge_repository.dart';
import '../../../../domain/models/geb_models.dart';

class ActiveProductContext {
  const ActiveProductContext({
    required this.handle,
    required this.title,
    required this.fit,
    this.gsm,
    this.colour,
    this.size,
  });

  final String handle;
  final String title;
  final String fit;
  final int? gsm;
  final String? colour;
  final String? size;
}

class ConciergeViewModel extends ChangeNotifier {
  ConciergeViewModel({required this._repository});

  final ConciergeRepository _repository;

  static const List<String> defaultStarters = <String>[
    'What size fits 5\'10" 74kg?',
    'Build an outfit under ₹2,500',
    'Tell me about Monsoon Acid Wash Tee in Brown',
    'How do COD & 7-day exchanges work?',
  ];

  final List<ConciergeTurn> _messages = <ConciergeTurn>[];
  List<String> _followUps = defaultStarters;
  ActiveProductContext? _activeProduct;
  String _modelLabel = 'claude-sonnet-5.5';
  bool _isBusy = false;

  List<ConciergeTurn> get messages =>
      List<ConciergeTurn>.unmodifiable(_messages);
  List<String> get followUps => _followUps;
  ActiveProductContext? get activeProduct => _activeProduct;
  String get modelLabel => _modelLabel;
  bool get isBusy => _isBusy;

  List<String> get activeChips {
    if (_messages.isNotEmpty) return _followUps;
    final ctx = _activeProduct;
    if (ctx == null) return defaultStarters;
    return <String>[
      'What size in ${ctx.title} fits 5\'10" 74kg?',
      'What cargos or shirt pair with ${ctx.title}?',
      if (ctx.gsm != null)
        'How heavy does ${ctx.gsm} GSM feel in Indian weather?'
      else
        'How do I care for ${ctx.title}?',
    ];
  }

  void setProductContext(ActiveProductContext? ctx) {
    _activeProduct = ctx;
    notifyListeners();
  }

  void clearConversation() {
    _messages.clear();
    _followUps = defaultStarters;
    notifyListeners();
  }

  Future<void> ask(String prompt) async {
    final text = prompt.trim();
    if (text.isEmpty || _isBusy) return;

    _messages.add(ConciergeTurn(role: 'user', content: text));
    _isBusy = true;
    notifyListeners();

    try {
      final res = await _repository.sendConversation(
        messages: _messages,
        productHandle: _activeProduct?.handle,
        selectedColour: _activeProduct?.colour,
        selectedSize: _activeProduct?.size,
      );
      _modelLabel = res.mode == 'live'
          ? res.model.replaceFirst('anthropic/', '')
          : 'GEB Concierge';
      _messages.add(
        ConciergeTurn(role: 'assistant', content: res.reply, picks: res.picks),
      );
      if (res.followUps.isNotEmpty) {
        _followUps = res.followUps;
      }
    } catch (e) {
      _messages.add(
        ConciergeTurn(
          role: 'assistant',
          content:
              'Hit a brief network snag reaching the GEB styling desk ($e). Try tapping your prompt again.',
        ),
      );
    } finally {
      _isBusy = false;
      notifyListeners();
    }
  }
}

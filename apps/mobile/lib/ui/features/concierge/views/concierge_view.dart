import 'package:material_ui/material_ui.dart';

import '../../../../config/geb_config.dart';
import '../../../../domain/models/geb_models.dart';
import '../../../core/geb_theme.dart';
import '../../../core/geb_widgets.dart';
import '../../home/view_models/catalog_view_model.dart';
import '../view_models/concierge_view_model.dart';

class ConciergeView extends StatefulWidget {
  const ConciergeView({
    super.key,
    required this.viewModel,
    required this.catalogViewModel,
    required this.onOpenProduct,
  });

  final ConciergeViewModel viewModel;
  final CatalogViewModel catalogViewModel;
  final ValueChanged<GebProduct> onOpenProduct;

  @override
  State<ConciergeView> createState() => _ConciergeViewState();
}

class _ConciergeViewState extends State<ConciergeView> {
  final TextEditingController _inputCtrl = TextEditingController();
  final ScrollController _scrollCtrl = ScrollController();

  @override
  void dispose() {
    _inputCtrl.dispose();
    _scrollCtrl.dispose();
    super.dispose();
  }

  Future<void> _send(String text) async {
    final trimmed = text.trim();
    if (trimmed.isEmpty) return;
    _inputCtrl.clear();
    await widget.viewModel.ask(trimmed);
    if (_scrollCtrl.hasClients) {
      await Future<void>.delayed(const Duration(milliseconds: 80));
      if (_scrollCtrl.hasClients) {
        await _scrollCtrl.animateTo(
          _scrollCtrl.position.maxScrollExtent,
          duration: const Duration(milliseconds: 240),
          curve: Curves.easeOut,
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.viewModel,
      builder: (context, _) {
        final vm = widget.viewModel;
        final ctx = vm.activeProduct;

        return Column(
          children: <Widget>[
            // Powered by Claude Status Header
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
              decoration: const BoxDecoration(
                color: GebColors.surface,
                border: Border(bottom: BorderSide(color: GebColors.linePanel)),
              ),
              child: Row(
                children: <Widget>[
                  Container(
                    width: 8,
                    height: 8,
                    decoration: const BoxDecoration(
                      color: GebColors.signal,
                      shape: BoxShape.circle,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Powered by ${vm.modelLabel} · OpenRouter',
                      style: GebTypography.body(12, weight: FontWeight.w700),
                    ),
                  ),
                  if (vm.messages.isNotEmpty)
                    GestureDetector(
                      onTap: vm.clearConversation,
                      child: Text(
                        'Clear',
                        style: GebTypography.body(
                          12,
                          weight: FontWeight.w700,
                          color: GebColors.muted,
                          decoration: TextDecoration.underline,
                        ),
                      ),
                    ),
                ],
              ),
            ),

            // Active Garment Context Banner
            if (ctx != null)
              Container(
                width: double.infinity,
                color: GebColors.tile,
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 8,
                ),
                child: Row(
                  children: <Widget>[
                    Expanded(
                      child: Text(
                        'STYLING: ${ctx.title} · ${ctx.fit}${ctx.gsm != null ? ' · ${ctx.gsm} GSM' : ''}${ctx.colour != null ? ' · ${ctx.colour}' : ''}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: GebTypography.body(12, weight: FontWeight.w700),
                      ),
                    ),
                    GestureDetector(
                      onTap: () => vm.setProductContext(null),
                      child: const Icon(Icons.close, size: 16),
                    ),
                  ],
                ),
              ),

            // Chat Transcript
            Expanded(
              child: ListView(
                controller: _scrollCtrl,
                padding: const EdgeInsets.all(16),
                children: <Widget>[
                  if (vm.messages.isEmpty)
                    Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: GebColors.surface,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: GebColors.linePanel),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: <Widget>[
                          Text(
                            'GEB AI STYLIST & CONCIERGE',
                            style: GebTypography.display(20),
                          ),
                          const SizedBox(height: 6),
                          Text(
                            'Drop your height and weight for exact chest-fit sizing across our 240–420 GSM cuts, build a full outfit under budget, or ask about COD, GST invoices, and 7-day size exchanges.',
                            style: GebTypography.body(
                              13.5,
                              color: GebColors.inkSoft,
                            ),
                          ),
                        ],
                      ),
                    ),

                  for (final msg in vm.messages) ...<Widget>[
                    Align(
                      alignment: msg.role == 'user'
                          ? Alignment.centerRight
                          : Alignment.centerLeft,
                      child: Container(
                        constraints: const BoxConstraints(maxWidth: 320),
                        margin: const EdgeInsets.only(bottom: 10),
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 11,
                        ),
                        decoration: BoxDecoration(
                          color: msg.role == 'user'
                              ? GebColors.ink
                              : GebColors.surface,
                          borderRadius: BorderRadius.circular(10),
                          border: msg.role == 'user'
                              ? null
                              : Border.all(color: GebColors.linePanel),
                        ),
                        child: Text(
                          msg.content,
                          style: GebTypography.body(
                            13.5,
                            color: msg.role == 'user'
                                ? GebColors.ground
                                : GebColors.ink,
                          ),
                        ),
                      ),
                    ),
                    if (msg.picks.isNotEmpty)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 12),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: <Widget>[
                            Text(
                              'STYLIST PICKS',
                              style: GebTypography.eyebrow(),
                            ),
                            const SizedBox(height: 6),
                            for (final pick in msg.picks)
                              _StylistPickTile(
                                pick: pick,
                                onTap: () {
                                  final full = widget.catalogViewModel
                                      .findByHandle(pick.handle);
                                  if (full != null) {
                                    widget.onOpenProduct(full);
                                  }
                                },
                              ),
                          ],
                        ),
                      ),
                  ],

                  if (vm.isBusy)
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: GebColors.surface,
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: GebColors.linePanel),
                      ),
                      child: Text(
                        'Claude is checking the rack…',
                        style: GebTypography.body(
                          13,
                          weight: FontWeight.w600,
                          color: GebColors.muted,
                        ),
                      ),
                    ),

                  if (!vm.isBusy && vm.activeChips.isNotEmpty) ...<Widget>[
                    const SizedBox(height: 12),
                    Text(
                      vm.messages.isEmpty ? 'TRY ASKING' : 'QUICK FOLLOW-UPS',
                      style: GebTypography.eyebrow(),
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: <Widget>[
                        for (final chip in vm.activeChips)
                          InkWell(
                            borderRadius: BorderRadius.circular(999),
                            onTap: () => _send(chip),
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 13,
                                vertical: 8,
                              ),
                              decoration: BoxDecoration(
                                color: GebColors.surface,
                                borderRadius: BorderRadius.circular(999),
                                border: Border.all(color: GebColors.line),
                              ),
                              child: Text(
                                chip,
                                style: GebTypography.body(
                                  12.5,
                                  weight: FontWeight.w600,
                                ),
                              ),
                            ),
                          ),
                      ],
                    ),
                  ],
                ],
              ),
            ),

            // Message Input Bar
            Container(
              padding: const EdgeInsets.fromLTRB(12, 10, 12, 12),
              decoration: const BoxDecoration(
                color: GebColors.ground,
                border: Border(top: BorderSide(color: GebColors.line)),
              ),
              child: Row(
                children: <Widget>[
                  Expanded(
                    child: TextField(
                      key: const Key('concierge_input'),
                      controller: _inputCtrl,
                      enabled: !vm.isBusy,
                      textInputAction: TextInputAction.send,
                      onSubmitted: _send,
                      decoration: const InputDecoration(
                        hintText: 'Ask size, outfits, COD or exchanges…',
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  SizedBox(
                    height: 46,
                    child: ElevatedButton(
                      key: const Key('concierge_send_btn'),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: GebColors.ink,
                        foregroundColor: GebColors.ground,
                        shape: const StadiumBorder(),
                      ),
                      onPressed: vm.isBusy
                          ? null
                          : () => _send(_inputCtrl.text),
                      child: Text(
                        'Ask',
                        style: GebTypography.body(
                          13.5,
                          weight: FontWeight.w700,
                          color: GebColors.ground,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        );
      },
    );
  }
}

class _StylistPickTile extends StatelessWidget {
  const _StylistPickTile({required this.pick, required this.onTap});

  final ConciergeProductPick pick;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final look = GebConfig.lookbookFor(pick.handle, colour: pick.colour);
    final imgUrl = look.isNotEmpty ? look.first.url : '';

    return GestureDetector(
      onTap: onTap,
      child: Container(
        margin: const EdgeInsets.only(bottom: 8),
        padding: const EdgeInsets.all(9),
        decoration: BoxDecoration(
          color: GebColors.surface,
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: GebColors.linePanel),
        ),
        child: Row(
          children: <Widget>[
            SizedBox(
              width: 54,
              height: 54,
              child: GebLookbookImage(
                url: imgUrl,
                fallbackLabel: pick.title,
                swatchColor: GebColors.parseHex(
                  pick.swatchHex,
                  colourName: pick.colour,
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  Text(
                    pick.title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: GebTypography.body(13.5, weight: FontWeight.w700),
                  ),
                  Text(
                    '${pick.fit}${pick.gsm > 0 ? ' · ${pick.gsm} GSM' : ''} · ${pick.colour}',
                    style: GebTypography.body(12, color: GebColors.muted),
                  ),
                  Text(
                    GebConfig.formatInr(pick.price),
                    style: GebTypography.body(13, weight: FontWeight.w700),
                  ),
                ],
              ),
            ),
            const Icon(Icons.arrow_forward, size: 17),
          ],
        ),
      ),
    );
  }
}

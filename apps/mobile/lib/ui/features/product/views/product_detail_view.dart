import 'package:material_ui/material_ui.dart';

import '../../../../config/geb_config.dart';
import '../../../../domain/models/geb_models.dart';
import '../../../core/geb_theme.dart';
import '../../../core/geb_widgets.dart';
import '../../cart/view_models/cart_view_model.dart';
import '../../concierge/view_models/concierge_view_model.dart';
import '../../home/view_models/catalog_view_model.dart';

class ProductDetailView extends StatefulWidget {
  const ProductDetailView({
    super.key,
    required this.product,
    required this.catalogViewModel,
    required this.cartViewModel,
    required this.onAskStylist,
    required this.onOpenBag,
    required this.onBuyNowCheckout,
  });

  final GebProduct product;
  final CatalogViewModel catalogViewModel;
  final CartViewModel cartViewModel;
  final ValueChanged<ActiveProductContext> onAskStylist;
  final VoidCallback onOpenBag;
  final VoidCallback onBuyNowCheckout;

  @override
  State<ProductDetailView> createState() => _ProductDetailViewState();
}

class _ProductDetailViewState extends State<ProductDetailView> {
  late String _selectedColour;
  String? _selectedSize;
  bool _showSizePrompt = false;
  int _photoIndex = 0;
  final PageController _pageController = PageController();

  final TextEditingController _pinCtrl = TextEditingController();
  ({
    bool serviceable,
    String city,
    String state,
    String etaLabel,
    bool codAvailable,
  })?
  _pinResult;

  final TextEditingController _restockPhoneCtrl = TextEditingController();
  bool _restockSubscribed = false;

  List<GebProductReview> _reviews = const <GebProductReview>[];
  bool _loadingReviews = true;

  @override
  void initState() {
    super.initState();
    _selectedColour = widget.product.colours.isNotEmpty
        ? widget.product.colours.first.name
        : 'Black';
    if (widget.product.sizes.length == 1) {
      _selectedSize = widget.product.sizes.first;
    } else {
      final catKey = widget.product.category?.handle ?? 'all';
      final saved = widget.catalogViewModel.savedSizes[catKey];
      if (saved != null && widget.product.sizes.contains(saved)) {
        _selectedSize = saved;
      }
    }
    _loadReviews();
  }

  Future<void> _loadReviews() async {
    try {
      final list = await widget.catalogViewModel.fetchReviews(
        widget.product.handle,
      );
      if (mounted) {
        setState(() {
          _reviews = list;
          _loadingReviews = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _loadingReviews = false);
    }
  }

  @override
  void dispose() {
    _pageController.dispose();
    _pinCtrl.dispose();
    _restockPhoneCtrl.dispose();
    super.dispose();
  }

  Future<void> _handleAdd({required bool buyNow}) async {
    final p = widget.product;
    if (_selectedSize == null) {
      setState(() => _showSizePrompt = true);
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('Pick a size first.')));
      return;
    }
    final variant = p.variantFor(_selectedColour, _selectedSize!);
    if (variant == null || variant.stock <= 0) return;

    final ok = await widget.cartViewModel.addToBag(variant.id);
    if (!mounted || !ok) return;

    if (buyNow) {
      Navigator.of(context).pop();
      widget.onBuyNowCheckout();
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          backgroundColor: GebColors.ink,
          content: Text(
            'Added ${p.title} ($_selectedColour · $_selectedSize) to bag.',
          ),
          action: SnackBarAction(
            label: 'VIEW BAG',
            textColor: GebColors.signal,
            onPressed: () {
              Navigator.of(context).pop();
              widget.onOpenBag();
            },
          ),
        ),
      );
    }
  }

  void _openSizeChart() {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: GebColors.ground,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(14)),
      ),
      builder: (ctx) => _SizeChartSheet(
        fit: widget.product.fit,
        sizes: widget.product.sizes,
        modelInfo: widget.product.modelInfo,
      ),
    );
  }

  void _openWriteReviewSheet() {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: GebColors.ground,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(14)),
      ),
      builder: (ctx) => _WriteReviewSheet(
        productHandle: widget.product.handle,
        catalogViewModel: widget.catalogViewModel,
        onSubmitted: _loadReviews,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.product;
    final lookbook = GebConfig.lookbookFor(
      p.handle,
      colour: _selectedColour,
      explicitImages: p.images,
    );
    final stockMap = p.stockForColour(_selectedColour);
    final activeVariant = _selectedSize != null
        ? p.variantFor(_selectedColour, _selectedSize!)
        : null;
    final left = _selectedSize != null ? (stockMap[_selectedSize!] ?? 0) : 99;
    final isSoldOut = _selectedSize != null && left <= 0;
    final activeColourObj = p.colours.firstWhere(
      (c) => c.name == _selectedColour,
      orElse: () => const GebColour(name: 'Black', hex: '#111111'),
    );
    final swatchColor = GebColors.parseHex(
      activeColourObj.hex,
      colourName: activeColourObj.name,
    );

    return Scaffold(
      appBar: AppBar(
        title: Text('GEB', style: GebTypography.display(24)),
        actions: <Widget>[
          ListenableBuilder(
            listenable: widget.catalogViewModel,
            builder: (context, _) {
              final saved = widget.catalogViewModel.isWishlisted(p.handle);
              return IconButton(
                tooltip: saved ? 'Remove from wishlist' : 'Save to wishlist',
                onPressed: () =>
                    widget.catalogViewModel.toggleWishlist(p.handle),
                icon: Icon(saved ? Icons.favorite : Icons.favorite_border),
              );
            },
          ),
        ],
      ),
      bottomNavigationBar: SafeArea(
        child: Container(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
          decoration: const BoxDecoration(
            color: GebColors.ground,
            border: Border(top: BorderSide(color: GebColors.line)),
          ),
          child: ListenableBuilder(
            listenable: widget.cartViewModel,
            builder: (context, _) {
              final busy = widget.cartViewModel.isBusy;
              return Row(
                children: <Widget>[
                  Expanded(
                    child: GebSecondaryButton(
                      key: const Key('pdp_add_to_bag'),
                      label: busy ? 'Adding…' : 'Add to bag',
                      onPressed: (busy || isSoldOut)
                          ? null
                          : () => _handleAdd(buyNow: false),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: GebPrimaryButton(
                      key: const Key('pdp_buy_now'),
                      label: 'Buy now',
                      isLoading: busy,
                      onPressed: isSoldOut
                          ? null
                          : () => _handleAdd(buyNow: true),
                    ),
                  ),
                ],
              );
            },
          ),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.only(bottom: 28),
        children: <Widget>[
          // 4-View Colour-Aware Swipeable Gallery
          AspectRatio(
            aspectRatio: 1,
            child: PageView.builder(
              controller: _pageController,
              itemCount: lookbook.length,
              onPageChanged: (idx) => setState(() => _photoIndex = idx),
              itemBuilder: (context, index) {
                return GebLookbookImage(
                  url: lookbook[index].url,
                  fallbackLabel: '${p.title} (${lookbook[index].label})',
                  swatchColor: swatchColor,
                  showAiBadge: p.images.isEmpty,
                  borderRadius: 0,
                );
              },
            ),
          ),

          if (lookbook.length > 1)
            SizedBox(
              height: 82,
              child: ListView.separated(
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 0),
                scrollDirection: Axis.horizontal,
                itemCount: lookbook.length,
                separatorBuilder: (context, index) => const SizedBox(width: 8),
                itemBuilder: (context, index) {
                  final active = _photoIndex == index;
                  return GestureDetector(
                    onTap: () {
                      setState(() => _photoIndex = index);
                      _pageController.animateToPage(
                        index,
                        duration: const Duration(milliseconds: 220),
                        curve: Curves.easeOutCubic,
                      );
                    },
                    child: Container(
                      width: 66,
                      padding: const EdgeInsets.all(3),
                      decoration: BoxDecoration(
                        color: GebColors.surface,
                        borderRadius: BorderRadius.circular(6),
                        border: Border.all(
                          color: active ? GebColors.ink : GebColors.line,
                          width: active ? 2 : 1,
                        ),
                      ),
                      child: Column(
                        children: <Widget>[
                          Expanded(
                            child: GebLookbookImage(
                              url: lookbook[index].url,
                              fallbackLabel: lookbook[index].label,
                              swatchColor: swatchColor,
                              borderRadius: 3,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            lookbook[index].label,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: GebTypography.body(
                              9.5,
                              weight: FontWeight.w700,
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),

          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                // Fit & Badge Chips
                Wrap(
                  spacing: 8,
                  children: <Widget>[
                    _PillBadge(
                      text: '${p.fit} fit',
                      bg: GebColors.tile,
                      fg: GebColors.ink,
                    ),
                    if (p.gsm != null)
                      _PillBadge(
                        text: '${p.gsm} GSM',
                        bg: GebColors.tile,
                        fg: GebColors.ink,
                      ),
                    if (p.badge != null)
                      _PillBadge(
                        text: p.badge!,
                        bg: GebColors.ink,
                        fg: GebColors.ground,
                      ),
                  ],
                ),
                const SizedBox(height: 10),
                Text(p.title.toUpperCase(), style: GebTypography.display(26)),
                const SizedBox(height: 10),

                // Price Block
                Wrap(
                  spacing: 8,
                  crossAxisAlignment: WrapCrossAlignment.end,
                  children: <Widget>[
                    Text(
                      GebConfig.formatInr(activeVariant?.price ?? p.price),
                      style: GebTypography.body(24, weight: FontWeight.w800),
                    ),
                    if ((activeVariant?.mrp ?? p.mrp) >
                        (activeVariant?.price ?? p.price)) ...<Widget>[
                      Text(
                        'MRP ${GebConfig.formatInr(activeVariant?.mrp ?? p.mrp)}',
                        style: GebTypography.body(
                          14.5,
                          color: GebColors.muted,
                          decoration: TextDecoration.lineThrough,
                        ),
                      ),
                      Text(
                        '${p.discountPercent}% off',
                        style: GebTypography.body(
                          14,
                          weight: FontWeight.w800,
                          color: GebColors.discountText,
                        ),
                      ),
                    ],
                  ],
                ),
                const SizedBox(height: 2),
                Text(
                  'Inclusive of all taxes (GST invoice included)',
                  style: GebTypography.body(12, color: GebColors.muted),
                ),

                const SizedBox(height: 14),

                // Offers Box
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: GebColors.surface,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: GebColors.ink),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Text('OFFERS FOR YOU', style: GebTypography.label()),
                      const SizedBox(height: 4),
                      Text(
                        '• FIRST10: 10% off your first order\n'
                        '• Free shipping on ₹${widget.catalogViewModel.policies.freeShippingThreshold}+',
                        style: GebTypography.body(13),
                      ),
                    ],
                  ),
                ),

                const SizedBox(height: 18),

                // Colour Swatches
                Text('COLOUR: $_selectedColour', style: GebTypography.label()),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 10,
                  children: <Widget>[
                    for (final c in p.colours)
                      GestureDetector(
                        key: Key('swatch_${c.name}'),
                        onTap: () {
                          setState(() {
                            _selectedColour = c.name;
                            _photoIndex = 0;
                            _restockSubscribed = false;
                          });
                          if (_pageController.hasClients) {
                            _pageController.jumpToPage(0);
                          }
                        },
                        child: Container(
                          width: 44,
                          height: 44,
                          padding: const EdgeInsets.all(3),
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            border: Border.all(
                              color: _selectedColour == c.name
                                  ? GebColors.ink
                                  : Colors.transparent,
                              width: 2,
                            ),
                          ),
                          child: Container(
                            decoration: BoxDecoration(
                              color: GebColors.parseHex(
                                c.hex,
                                colourName: c.name,
                              ),
                              shape: BoxShape.circle,
                              border: Border.all(color: GebColors.subtle),
                            ),
                          ),
                        ),
                      ),
                  ],
                ),

                const SizedBox(height: 18),

                // Size Selector Header + Size Chart Link
                Row(
                  children: <Widget>[
                    Expanded(
                      child: Text(
                        'SIZE${_selectedSize != null ? ': $_selectedSize' : ''}',
                        style: GebTypography.label(),
                      ),
                    ),
                    if (p.sizes.length > 1)
                      TextButton.icon(
                        onPressed: _openSizeChart,
                        icon: const Icon(Icons.straighten, size: 16),
                        label: Text(
                          'Size chart',
                          style: GebTypography.body(
                            13,
                            weight: FontWeight.w700,
                            decoration: TextDecoration.underline,
                          ),
                        ),
                      ),
                  ],
                ),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: <Widget>[
                    for (final s in p.sizes)
                      Builder(
                        builder: (context) {
                          final stock = stockMap[s] ?? 0;
                          final selected = _selectedSize == s;
                          final out = stock <= 0;
                          return InkWell(
                            key: Key('size_$s'),
                            onTap: () {
                              setState(() {
                                _selectedSize = s;
                                _showSizePrompt = false;
                                _restockSubscribed = false;
                              });
                              widget.catalogViewModel.rememberSize(
                                p.category?.handle ?? 'all',
                                s,
                              );
                            },
                            child: Container(
                              constraints: const BoxConstraints(minWidth: 48),
                              height: 46,
                              padding: const EdgeInsets.symmetric(
                                horizontal: 14,
                              ),
                              decoration: BoxDecoration(
                                color: selected
                                    ? GebColors.ink
                                    : out
                                    ? GebColors.tile
                                    : GebColors.surface,
                                borderRadius: BorderRadius.circular(6),
                                border: Border.all(
                                  color: selected
                                      ? GebColors.ink
                                      : GebColors.line,
                                  width: selected ? 2 : 1,
                                ),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: <Widget>[
                                  Text(
                                    s,
                                    style: GebTypography.body(
                                      13.5,
                                      weight: FontWeight.w700,
                                      color: selected
                                          ? GebColors.ground
                                          : out
                                          ? GebColors.subtle
                                          : GebColors.ink,
                                      decoration: out && !selected
                                          ? TextDecoration.lineThrough
                                          : null,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          );
                        },
                      ),
                  ],
                ),
                if (_showSizePrompt)
                  Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: Text(
                      'Pick a size first. We\'ll wait.',
                      style: GebTypography.body(
                        13,
                        weight: FontWeight.w700,
                        color: GebColors.discountText,
                      ),
                    ),
                  ),
                if (_selectedSize != null && !isSoldOut && left <= 3)
                  Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: Text(
                      'Only $left left in $_selectedSize. Move fast.',
                      style: GebTypography.body(
                        13,
                        weight: FontWeight.w700,
                        color: GebColors.discountText,
                      ),
                    ),
                  ),

                // Sold-out Back-in-Stock WhatsApp Alert
                if (isSoldOut) ...<Widget>[
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: GebColors.surface,
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: GebColors.linePanel),
                    ),
                    child: _restockSubscribed
                        ? Text(
                            'Done. We\'ll ping you on WhatsApp when $_selectedSize in $_selectedColour is back.',
                            style: GebTypography.body(
                              13,
                              weight: FontWeight.w700,
                              color: GebColors.successText,
                            ),
                          )
                        : Row(
                            children: <Widget>[
                              Expanded(
                                child: TextField(
                                  controller: _restockPhoneCtrl,
                                  keyboardType: TextInputType.phone,
                                  maxLength: 10,
                                  decoration: const InputDecoration(
                                    counterText: '',
                                    hintText:
                                        '10-digit mobile for restock alert',
                                  ),
                                ),
                              ),
                              const SizedBox(width: 8),
                              ElevatedButton(
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: GebColors.ink,
                                  foregroundColor: GebColors.ground,
                                  minimumSize: const Size(0, 46),
                                ),
                                onPressed: () async {
                                  final ph = _restockPhoneCtrl.text.trim();
                                  if (ph.length != 10) return;
                                  setState(() => _restockSubscribed = true);
                                  await widget.catalogViewModel
                                      .subscribeBackInStock(
                                        handle: p.handle,
                                        title: p.title,
                                        colour: _selectedColour,
                                        size: _selectedSize!,
                                        phone: ph,
                                      );
                                },
                                child: const Text('Notify me'),
                              ),
                            ],
                          ),
                  ),
                ],

                const SizedBox(height: 16),

                // Ask Claude AI Stylist Button
                OutlinedButton.icon(
                  key: const Key('pdp_ask_ai_stylist'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: GebColors.ink,
                    backgroundColor: GebColors.surface,
                    side: const BorderSide(color: GebColors.ink),
                    minimumSize: const Size(double.infinity, 46),
                    shape: const StadiumBorder(),
                  ),
                  onPressed: () {
                    Navigator.of(context).pop();
                    widget.onAskStylist(
                      ActiveProductContext(
                        handle: p.handle,
                        title: p.title,
                        fit: p.fit,
                        gsm: p.gsm,
                        colour: _selectedColour,
                        size: _selectedSize,
                      ),
                    );
                  },
                  icon: const Icon(Icons.auto_awesome, size: 17),
                  label: Text(
                    'Ask Claude AI Stylist about size & styling',
                    style: GebTypography.body(13, weight: FontWeight.w700),
                  ),
                ),

                const SizedBox(height: 18),

                // PIN Code Delivery & COD Check
                Text('CHECK DELIVERY & COD', style: GebTypography.label()),
                const SizedBox(height: 8),
                Row(
                  children: <Widget>[
                    Expanded(
                      child: TextField(
                        controller: _pinCtrl,
                        keyboardType: TextInputType.number,
                        maxLength: 6,
                        decoration: const InputDecoration(
                          counterText: '',
                          hintText: 'Enter 6-digit PIN code (e.g. 560038)',
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    ElevatedButton(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: GebColors.ink,
                        foregroundColor: GebColors.ground,
                        minimumSize: const Size(84, 46),
                      ),
                      onPressed: () {
                        setState(() {
                          _pinResult = GebConfig.lookupPincode(_pinCtrl.text);
                        });
                      },
                      child: const Text('Check'),
                    ),
                  ],
                ),
                if (_pinResult != null) ...<Widget>[
                  const SizedBox(height: 8),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: _pinResult!.serviceable
                          ? GebColors.successBg
                          : GebColors.warningBg,
                      borderRadius: BorderRadius.circular(6),
                    ),
                    child: Text(
                      _pinResult!.serviceable
                          ? '${_pinResult!.city}, ${_pinResult!.state} · ${_pinResult!.etaLabel}\n'
                                '${_pinResult!.codAvailable ? 'Cash on Delivery available (+₹${widget.catalogViewModel.policies.codFee})' : 'Prepaid delivery only'}'
                          : _pinResult!.etaLabel,
                      style: GebTypography.body(
                        12.5,
                        weight: FontWeight.w600,
                        color: _pinResult!.serviceable
                            ? GebColors.successText
                            : GebColors.warningText,
                      ),
                    ),
                  ),
                ],

                const SizedBox(height: 22),

                // Product Story, Fabric & Wash Care
                _DetailPanel(
                  title: 'THE CUT & FABRIC',
                  body:
                      '${p.description}\n\n${p.story}\n\nFabric: ${p.fabric}${p.gsm != null ? ' (${p.gsm} GSM)' : ''}',
                ),
                const SizedBox(height: 10),
                if (p.washCare.isNotEmpty)
                  _DetailPanel(title: 'WASH CARE', body: p.washCare),

                const SizedBox(height: 22),

                // Verified Customer Reviews
                Row(
                  children: <Widget>[
                    Expanded(
                      child: Text(
                        'REVIEWS (${_reviews.length})',
                        style: GebTypography.display(20),
                      ),
                    ),
                    TextButton(
                      onPressed: _openWriteReviewSheet,
                      child: Text(
                        'Write a review',
                        style: GebTypography.body(13, weight: FontWeight.w700),
                      ),
                    ),
                  ],
                ),
                if (_loadingReviews)
                  const Padding(
                    padding: EdgeInsets.all(12),
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                else if (_reviews.isEmpty)
                  Text(
                    'Be the first to drop a fit review on this piece.',
                    style: GebTypography.body(13, color: GebColors.muted),
                  )
                else
                  for (final rev in _reviews)
                    Container(
                      margin: const EdgeInsets.only(top: 10),
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: GebColors.surface,
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: GebColors.linePanel),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: <Widget>[
                          Row(
                            children: <Widget>[
                              Text(
                                '★' * rev.rating,
                                style: GebTypography.body(
                                  13,
                                  weight: FontWeight.w800,
                                ),
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  rev.title,
                                  style: GebTypography.body(
                                    13.5,
                                    weight: FontWeight.w700,
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 4),
                          Text(rev.body, style: GebTypography.body(13)),
                          const SizedBox(height: 4),
                          Text(
                            '${rev.authorName}${rev.verifiedBuyer ? ' · Verified buyer' : ''} · Fit: ${rev.fitFeedback}',
                            style: GebTypography.body(
                              11.5,
                              color: GebColors.muted,
                            ),
                          ),
                        ],
                      ),
                    ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _PillBadge extends StatelessWidget {
  const _PillBadge({required this.text, required this.bg, required this.fg});

  final String text;
  final Color bg;
  final Color fg;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        text,
        style: GebTypography.body(11.5, weight: FontWeight.w700, color: fg),
      ),
    );
  }
}

class _DetailPanel extends StatelessWidget {
  const _DetailPanel({required this.title, required this.body});

  final String title;
  final String body;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: GebColors.surface,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: GebColors.linePanel),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Text(title, style: GebTypography.label()),
          const SizedBox(height: 6),
          Text(body, style: GebTypography.body(13.5, color: GebColors.inkSoft)),
        ],
      ),
    );
  }
}

class _SizeChartSheet extends StatefulWidget {
  const _SizeChartSheet({
    required this.fit,
    required this.sizes,
    this.modelInfo,
  });

  final String fit;
  final List<String> sizes;
  final String? modelInfo;

  @override
  State<_SizeChartSheet> createState() => _SizeChartSheetState();
}

class _SizeChartSheetState extends State<_SizeChartSheet> {
  bool _inCm = false;

  static const Map<String, List<double>> _base = <String, List<double>>{
    'Regular': <double>[38, 26.5, 7.5, 16.5],
    'Relaxed': <double>[40, 27, 8, 17.5],
    'Oversized': <double>[42, 27.5, 9, 21],
  };
  static const List<double> _step = <double>[2, 0.75, 0.5, 1];

  String _fmt(double inches) {
    if (!_inCm) {
      return inches == inches.roundToDouble()
          ? inches.round().toString()
          : inches.toStringAsFixed(1);
    }
    return (inches * 2.54).round().toString();
  }

  @override
  Widget build(BuildContext context) {
    final base = _base[widget.fit] ?? _base['Regular']!;
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 18, 16, 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: <Widget>[
                Text(
                  'SIZE CHART (${widget.fit.toUpperCase()})',
                  style: GebTypography.display(20),
                ),
                SegmentedButton<bool>(
                  segments: const <ButtonSegment<bool>>[
                    ButtonSegment<bool>(value: false, label: Text('in')),
                    ButtonSegment<bool>(value: true, label: Text('cm')),
                  ],
                  selected: <bool>{_inCm},
                  onSelectionChanged: (v) => setState(() => _inCm = v.first),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Table(
              border: TableBorder.all(color: GebColors.linePanel),
              children: <TableRow>[
                TableRow(
                  decoration: const BoxDecoration(color: GebColors.tile),
                  children: <Widget>[
                    for (final h in const <String>[
                      'Size',
                      'Chest',
                      'Length',
                      'Sleeve',
                      'Shoulder',
                    ])
                      Padding(
                        padding: const EdgeInsets.all(8),
                        child: Text(
                          h,
                          style: GebTypography.body(
                            12,
                            weight: FontWeight.w700,
                          ),
                        ),
                      ),
                  ],
                ),
                for (var i = 0; i < widget.sizes.length; i++)
                  TableRow(
                    children: <Widget>[
                      Padding(
                        padding: const EdgeInsets.all(8),
                        child: Text(
                          widget.sizes[i],
                          style: GebTypography.body(
                            12.5,
                            weight: FontWeight.w700,
                          ),
                        ),
                      ),
                      for (var k = 0; k < 4; k++)
                        Padding(
                          padding: const EdgeInsets.all(8),
                          child: Text(
                            _fmt(base[k] + _step[k] * i),
                            style: GebTypography.body(12.5),
                          ),
                        ),
                    ],
                  ),
              ],
            ),
            if (widget.modelInfo != null) ...<Widget>[
              const SizedBox(height: 10),
              Text(
                widget.modelInfo!,
                style: GebTypography.body(12.5, color: GebColors.muted),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _WriteReviewSheet extends StatefulWidget {
  const _WriteReviewSheet({
    required this.productHandle,
    required this.catalogViewModel,
    required this.onSubmitted,
  });

  final String productHandle;
  final CatalogViewModel catalogViewModel;
  final VoidCallback onSubmitted;

  @override
  State<_WriteReviewSheet> createState() => _WriteReviewSheetState();
}

class _WriteReviewSheetState extends State<_WriteReviewSheet> {
  final TextEditingController _nameCtrl = TextEditingController();
  final TextEditingController _titleCtrl = TextEditingController();
  final TextEditingController _bodyCtrl = TextEditingController();
  int _rating = 5;
  String _fit = 'true';
  bool _submitting = false;

  @override
  void dispose() {
    _nameCtrl.dispose();
    _titleCtrl.dispose();
    _bodyCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.fromLTRB(
        16,
        18,
        16,
        MediaQuery.of(context).viewInsets.bottom + 24,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Text('WRITE A REVIEW', style: GebTypography.display(20)),
          const SizedBox(height: 12),
          TextField(
            controller: _nameCtrl,
            decoration: const InputDecoration(labelText: 'Your name'),
          ),
          const SizedBox(height: 10),
          Row(
            children: <Widget>[
              Text('Rating: ', style: GebTypography.body(13.5)),
              for (var s = 1; s <= 5; s++)
                IconButton(
                  onPressed: () => setState(() => _rating = s),
                  icon: Icon(
                    s <= _rating ? Icons.star : Icons.star_border,
                    color: GebColors.ink,
                  ),
                ),
            ],
          ),
          SegmentedButton<String>(
            segments: const <ButtonSegment<String>>[
              ButtonSegment<String>(value: 'small', label: Text('Runs small')),
              ButtonSegment<String>(value: 'true', label: Text('True to size')),
              ButtonSegment<String>(value: 'large', label: Text('Runs large')),
            ],
            selected: <String>{_fit},
            onSelectionChanged: (v) => setState(() => _fit = v.first),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _titleCtrl,
            decoration: const InputDecoration(labelText: 'Headline'),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _bodyCtrl,
            maxLines: 3,
            decoration: const InputDecoration(
              labelText: 'How is the fabric, drape, and fit?',
            ),
          ),
          const SizedBox(height: 14),
          GebPrimaryButton(
            label: 'Submit review',
            isLoading: _submitting,
            onPressed: () async {
              if (_nameCtrl.text.trim().isEmpty ||
                  _bodyCtrl.text.trim().isEmpty) {
                return;
              }
              setState(() => _submitting = true);
              await widget.catalogViewModel.submitReview(
                handle: widget.productHandle,
                authorName: _nameCtrl.text.trim(),
                rating: _rating,
                title: _titleCtrl.text.trim().isEmpty
                    ? 'Solid fit'
                    : _titleCtrl.text.trim(),
                body: _bodyCtrl.text.trim(),
                fitFeedback: _fit,
              );
              widget.onSubmitted();
              if (context.mounted) Navigator.of(context).pop();
            },
          ),
        ],
      ),
    );
  }
}

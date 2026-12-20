import 'package:material_ui/material_ui.dart';

import '../../../../config/geb_config.dart';
import '../../../../domain/models/geb_models.dart';
import '../../../core/geb_theme.dart';
import '../../../core/geb_widgets.dart';
import '../view_models/catalog_view_model.dart';

class HomeView extends StatelessWidget {
  const HomeView({
    super.key,
    required this.viewModel,
    required this.onOpenProduct,
    required this.onOpenShop,
    required this.onOpenStylist,
  });

  final CatalogViewModel viewModel;
  final ValueChanged<GebProduct> onOpenProduct;
  final ValueChanged<String?> onOpenShop;
  final VoidCallback onOpenStylist;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: viewModel,
      builder: (context, _) {
        if (viewModel.isLoading && viewModel.products.isEmpty) {
          return const Center(
            child: CircularProgressIndicator(color: GebColors.ink),
          );
        }

        if (viewModel.error != null && viewModel.products.isEmpty) {
          return Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  Text('COULD NOT REACH GEB', style: GebTypography.display(22)),
                  const SizedBox(height: 8),
                  Text(
                    viewModel.error!,
                    textAlign: TextAlign.center,
                    style: GebTypography.body(13.5, color: GebColors.muted),
                  ),
                  const SizedBox(height: 16),
                  GebPrimaryButton(
                    label: 'Retry',
                    onPressed: () => viewModel.initialize(forceRefresh: true),
                  ),
                ],
              ),
            ),
          );
        }

        final monsoon = viewModel.findByHandle('monsoon-acid-wash-tee');
        final fastest = viewModel.inCollection('fastest-selling');
        final newDrops = viewModel.inCollection('new-drops');
        final winter = viewModel.inCollection('winter-layers');

        return RefreshIndicator(
          color: GebColors.ink,
          onRefresh: () => viewModel.initialize(forceRefresh: true),
          child: ListView(
            padding: const EdgeInsets.only(bottom: 28),
            children: <Widget>[
              // Promo Ticker
              Container(
                color: GebColors.ink,
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 8,
                ),
                child: Text(
                  'FREE SHIPPING ₹${viewModel.policies.freeShippingThreshold}+  •  CODE FIRST10 FOR 10% OFF  •  7-DAY EXCHANGES',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  textAlign: TextAlign.center,
                  style: GebTypography.body(
                    11,
                    weight: FontWeight.w700,
                    color: GebColors.darkText,
                    letterSpacing: 0.6,
                  ),
                ),
              ),

              // Dark Editorial Hero
              Container(
                color: GebColors.ink,
                padding: const EdgeInsets.fromLTRB(16, 18, 16, 22),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Text(
                      'DROP 12 · MONSOON EDIT',
                      style: GebTypography.eyebrow(
                        color: GebColors.darkTextMuted,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Text(
                      'LOUD CLOTHES\nFOR QUIET\nPEOPLE',
                      style: GebTypography.display(
                        40,
                        color: GebColors.darkText,
                        height: 0.94,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Text(
                      'Heavyweight tees, parachute cargos and shirts cut for Indian weather. Made in Tiruppur, worn everywhere.',
                      style: GebTypography.body(
                        14,
                        color: GebColors.darkTextMuted,
                      ),
                    ),
                    const SizedBox(height: 16),
                    Row(
                      children: <Widget>[
                        Expanded(
                          child: GebPrimaryButton(
                            label: 'Shop the drop',
                            isAccent: true,
                            icon: Icons.arrow_forward,
                            onPressed: () => onOpenShop(null),
                          ),
                        ),
                        const SizedBox(width: 10),
                        OutlinedButton.icon(
                          style: OutlinedButton.styleFrom(
                            foregroundColor: GebColors.darkText,
                            side: const BorderSide(
                              color: GebColors.darkLineStrong,
                            ),
                            minimumSize: const Size(0, 50),
                            shape: const StadiumBorder(),
                          ),
                          onPressed: onOpenStylist,
                          icon: const Icon(Icons.auto_awesome, size: 16),
                          label: Text(
                            'AI Stylist',
                            style: GebTypography.body(
                              13.5,
                              weight: FontWeight.w700,
                              color: GebColors.darkText,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    AspectRatio(
                      aspectRatio: 16 / 10,
                      child: GebLookbookImage(
                        url: GebConfig.resolveAssetUrl('/monsoon.jpg'),
                        fallbackLabel: 'Drop 12 Campaign',
                        borderRadius: 8,
                      ),
                    ),
                  ],
                ),
              ),

              // Category Strip
              if (viewModel.categories.isNotEmpty)
                SizedBox(
                  height: 58,
                  child: ListView.separated(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 10,
                    ),
                    scrollDirection: Axis.horizontal,
                    itemCount: viewModel.categories.length + 1,
                    separatorBuilder: (context, index) =>
                        const SizedBox(width: 8),
                    itemBuilder: (context, index) {
                      if (index == 0) {
                        return ActionChip(
                          backgroundColor: GebColors.ink,
                          side: const BorderSide(color: GebColors.ink),
                          shape: const StadiumBorder(),
                          label: Text(
                            'Shop All (${viewModel.products.length})',
                            style: GebTypography.body(
                              13,
                              weight: FontWeight.w700,
                              color: GebColors.ground,
                            ),
                          ),
                          onPressed: () => onOpenShop('all'),
                        );
                      }
                      final cat = viewModel.categories[index - 1];
                      return ActionChip(
                        backgroundColor: GebColors.surface,
                        side: const BorderSide(color: GebColors.line),
                        shape: const StadiumBorder(),
                        label: Text(
                          cat.name,
                          style: GebTypography.body(
                            13,
                            weight: FontWeight.w600,
                          ),
                        ),
                        onPressed: () => onOpenShop(cat.handle),
                      );
                    },
                  ),
                ),

              // Spotlight Banner: Monsoon Acid Wash Tee (New AI Brown Variant)
              if (monsoon != null)
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
                  child: GestureDetector(
                    onTap: () => onOpenProduct(monsoon),
                    child: Container(
                      decoration: BoxDecoration(
                        color: GebColors.surface,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: GebColors.linePanel),
                      ),
                      padding: const EdgeInsets.all(12),
                      child: Row(
                        children: <Widget>[
                          SizedBox(
                            width: 104,
                            height: 104,
                            child: GebLookbookImage(
                              url: GebConfig.resolveAssetUrl(
                                '/looks/monsoon-acid-wash-tee-brown-0.webp',
                              ),
                              fallbackLabel: monsoon.title,
                              swatchColor: GebColors.swatches['Brown']!,
                              showAiBadge: true,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: <Widget>[
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 7,
                                    vertical: 2.5,
                                  ),
                                  decoration: BoxDecoration(
                                    color: GebColors.signal,
                                    borderRadius: BorderRadius.circular(4),
                                  ),
                                  child: Text(
                                    'NEW · BROWN ACID WASH',
                                    style: GebTypography.body(
                                      10,
                                      weight: FontWeight.w800,
                                    ),
                                  ),
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  monsoon.title.toUpperCase(),
                                  style: GebTypography.display(18),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  '260 GSM hand-washed cotton in Brown, Ash & Navy · ${GebConfig.formatInr(monsoon.price)}',
                                  style: GebTypography.body(
                                    12.5,
                                    color: GebColors.inkSoft,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const Icon(Icons.chevron_right, color: GebColors.ink),
                        ],
                      ),
                    ),
                  ),
                ),

              if (newDrops.isNotEmpty)
                _ProductRailSection(
                  eyebrow: 'JUST LANDED',
                  title: 'NEW DROPS',
                  products: newDrops,
                  viewModel: viewModel,
                  onOpenProduct: onOpenProduct,
                  onSeeAll: () => onOpenShop('all'),
                ),

              if (fastest.isNotEmpty)
                _ProductRailSection(
                  eyebrow: 'MOVING FAST',
                  title: 'FASTEST SELLING',
                  products: fastest,
                  viewModel: viewModel,
                  onOpenProduct: onOpenProduct,
                  onSeeAll: () => onOpenShop('all'),
                ),

              if (winter.isNotEmpty)
                _ProductRailSection(
                  eyebrow: 'HEAVY GSM',
                  title: 'WINTER LAYERS',
                  products: winter,
                  viewModel: viewModel,
                  onOpenProduct: onOpenProduct,
                  onSeeAll: () => onOpenShop('all'),
                ),
            ],
          ),
        );
      },
    );
  }
}

class _ProductRailSection extends StatelessWidget {
  const _ProductRailSection({
    required this.eyebrow,
    required this.title,
    required this.products,
    required this.viewModel,
    required this.onOpenProduct,
    required this.onSeeAll,
  });

  final String eyebrow;
  final String title;
  final List<GebProduct> products;
  final CatalogViewModel viewModel;
  final ValueChanged<GebProduct> onOpenProduct;
  final VoidCallback onSeeAll;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: 24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              crossAxisAlignment: CrossAxisAlignment.end,
              children: <Widget>[
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Text(eyebrow, style: GebTypography.eyebrow()),
                    const SizedBox(height: 2),
                    Text(title, style: GebTypography.display(23)),
                  ],
                ),
                TextButton(
                  onPressed: onSeeAll,
                  child: Text(
                    'See all →',
                    style: GebTypography.body(13, weight: FontWeight.w700),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 10),
          SizedBox(
            height: 274,
            child: ListView.separated(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              scrollDirection: Axis.horizontal,
              itemCount: products.length,
              separatorBuilder: (context, index) => const SizedBox(width: 12),
              itemBuilder: (context, index) {
                final item = products[index];
                return SizedBox(
                  width: 176,
                  child: GebProductCard(
                    product: item,
                    isWishlisted: viewModel.isWishlisted(item.handle),
                    onTap: () => onOpenProduct(item),
                    onToggleWishlist: () =>
                        viewModel.toggleWishlist(item.handle),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

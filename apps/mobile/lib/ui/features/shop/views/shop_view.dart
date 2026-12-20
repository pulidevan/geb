import 'package:material_ui/material_ui.dart';

import '../../../../domain/models/geb_models.dart';
import '../../../core/geb_theme.dart';
import '../../../core/geb_widgets.dart';
import '../../home/view_models/catalog_view_model.dart';

class ShopView extends StatefulWidget {
  const ShopView({
    super.key,
    required this.viewModel,
    required this.onOpenProduct,
  });

  final CatalogViewModel viewModel;
  final ValueChanged<GebProduct> onOpenProduct;

  @override
  State<ShopView> createState() => _ShopViewState();
}

class _ShopViewState extends State<ShopView> {
  final TextEditingController _searchCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _searchCtrl.text = widget.viewModel.searchQuery;
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.viewModel,
      builder: (context, _) {
        final vm = widget.viewModel;
        final items = vm.filteredProducts;
        final hasFilters =
            vm.selectedCategory != 'all' ||
            vm.selectedFit != 'all' ||
            vm.searchQuery.isNotEmpty;

        return Column(
          children: <Widget>[
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
              child: TextField(
                key: const Key('shop_search_input'),
                controller: _searchCtrl,
                onChanged: vm.setSearchQuery,
                decoration: InputDecoration(
                  hintText: 'Search tees, shirts, cargos, acid wash…',
                  prefixIcon: const Icon(Icons.search, size: 20),
                  suffixIcon: vm.searchQuery.isNotEmpty
                      ? IconButton(
                          icon: const Icon(Icons.close, size: 18),
                          onPressed: () {
                            _searchCtrl.clear();
                            vm.setSearchQuery('');
                          },
                        )
                      : null,
                ),
              ),
            ),

            // Category Filter Chips
            SizedBox(
              height: 44,
              child: ListView(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.symmetric(horizontal: 16),
                children: <Widget>[
                  _FilterPill(
                    label: 'All',
                    selected: vm.selectedCategory == 'all',
                    onTap: () => vm.setSelectedCategory('all'),
                  ),
                  for (final cat in vm.categories)
                    _FilterPill(
                      label: cat.name,
                      selected: vm.selectedCategory == cat.handle,
                      onTap: () => vm.setSelectedCategory(cat.handle),
                    ),
                ],
              ),
            ),
            const SizedBox(height: 6),

            // Fit Filter Row
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Row(
                children: <Widget>[
                  Expanded(
                    child: SingleChildScrollView(
                      scrollDirection: Axis.horizontal,
                      child: Row(
                        children: <Widget>[
                          for (final fit in const <String>[
                            'all',
                            'Oversized',
                            'Relaxed',
                            'Regular',
                          ])
                            _FilterPill(
                              label: fit == 'all' ? 'Any Fit' : '$fit Fit',
                              selected: vm.selectedFit == fit,
                              onTap: () => vm.setSelectedFit(fit),
                              compact: true,
                            ),
                        ],
                      ),
                    ),
                  ),
                  if (hasFilters)
                    TextButton(
                      onPressed: () {
                        _searchCtrl.clear();
                        vm.clearFilters();
                      },
                      child: Text(
                        'Clear',
                        style: GebTypography.body(
                          12.5,
                          weight: FontWeight.w700,
                          color: GebColors.discountText,
                        ),
                      ),
                    ),
                ],
              ),
            ),

            Padding(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
              child: Align(
                alignment: Alignment.centerLeft,
                child: Text(
                  '${items.length} ${items.length == 1 ? 'STYLE' : 'STYLES'}',
                  style: GebTypography.eyebrow(),
                ),
              ),
            ),

            Expanded(
              child: items.isEmpty
                  ? Center(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: <Widget>[
                          Text(
                            'NO MATCHING STYLES',
                            style: GebTypography.display(20),
                          ),
                          const SizedBox(height: 6),
                          Text(
                            'Try clearing a filter or searching another cut.',
                            style: GebTypography.body(
                              13.5,
                              color: GebColors.muted,
                            ),
                          ),
                        ],
                      ),
                    )
                  : GridView.builder(
                      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                      gridDelegate:
                          const SliverGridDelegateWithFixedCrossAxisCount(
                            crossAxisCount: 2,
                            crossAxisSpacing: 12,
                            mainAxisSpacing: 18,
                            childAspectRatio: 0.62,
                          ),
                      itemCount: items.length,
                      itemBuilder: (context, index) {
                        final product = items[index];
                        return GebProductCard(
                          product: product,
                          isWishlisted: vm.isWishlisted(product.handle),
                          onTap: () => widget.onOpenProduct(product),
                          onToggleWishlist: () =>
                              vm.toggleWishlist(product.handle),
                        );
                      },
                    ),
            ),
          ],
        );
      },
    );
  }
}

class _FilterPill extends StatelessWidget {
  const _FilterPill({
    required this.label,
    required this.selected,
    required this.onTap,
    this.compact = false,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(right: 7),
      child: InkWell(
        borderRadius: BorderRadius.circular(999),
        onTap: onTap,
        child: Container(
          padding: EdgeInsets.symmetric(
            horizontal: compact ? 12 : 14,
            vertical: compact ? 6 : 8,
          ),
          decoration: BoxDecoration(
            color: selected ? GebColors.ink : GebColors.surface,
            borderRadius: BorderRadius.circular(999),
            border: Border.all(
              color: selected ? GebColors.ink : GebColors.line,
            ),
          ),
          child: Text(
            label,
            style: GebTypography.body(
              compact ? 12 : 13,
              weight: FontWeight.w600,
              color: selected ? GebColors.ground : GebColors.ink,
            ),
          ),
        ),
      ),
    );
  }
}

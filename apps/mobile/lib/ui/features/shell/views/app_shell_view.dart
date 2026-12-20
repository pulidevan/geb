import 'package:material_ui/material_ui.dart';

import '../../../../domain/models/geb_models.dart';
import '../../../core/geb_theme.dart';
import '../../account/view_models/account_view_model.dart';
import '../../account/views/account_view.dart';
import '../../cart/view_models/cart_view_model.dart';
import '../../cart/views/cart_view.dart';
import '../../cart/views/checkout_view.dart';
import '../../concierge/view_models/concierge_view_model.dart';
import '../../concierge/views/concierge_view.dart';
import '../../home/view_models/catalog_view_model.dart';
import '../../home/views/home_view.dart';
import '../../product/views/product_detail_view.dart';
import '../../shop/views/shop_view.dart';

class AppShellView extends StatefulWidget {
  const AppShellView({
    super.key,
    required this.catalogViewModel,
    required this.cartViewModel,
    required this.conciergeViewModel,
    required this.accountViewModel,
  });

  final CatalogViewModel catalogViewModel;
  final CartViewModel cartViewModel;
  final ConciergeViewModel conciergeViewModel;
  final AccountViewModel accountViewModel;

  @override
  State<AppShellView> createState() => _AppShellViewState();
}

class _AppShellViewState extends State<AppShellView> {
  int _tabIndex = 0;

  void _openProduct(GebProduct product) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => ProductDetailView(
          product: product,
          catalogViewModel: widget.catalogViewModel,
          cartViewModel: widget.cartViewModel,
          onAskStylist: (ctx) {
            widget.conciergeViewModel.setProductContext(ctx);
            setState(() => _tabIndex = 2);
          },
          onOpenBag: () => setState(() => _tabIndex = 3),
          onBuyNowCheckout: _openCheckout,
        ),
      ),
    );
  }

  void _openCheckout() {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => CheckoutView(
          cartViewModel: widget.cartViewModel,
          catalogViewModel: widget.catalogViewModel,
          accountViewModel: widget.accountViewModel,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Container(height: 1, color: GebColors.line),
        ),
        leadingWidth: 140,
        leading: Padding(
          padding: const EdgeInsets.only(left: 12),
          child: Align(
            alignment: Alignment.centerLeft,
            child: InkWell(
              borderRadius: BorderRadius.circular(999),
              onTap: () => setState(() => _tabIndex = 2),
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 5,
                ),
                decoration: BoxDecoration(
                  color: GebColors.surface,
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(color: GebColors.line),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[
                    const Icon(Icons.auto_awesome, size: 13),
                    const SizedBox(width: 4),
                    Flexible(
                      child: Text(
                        'AI Stylist',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: GebTypography.body(
                          11.5,
                          weight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
        title: GestureDetector(
          onTap: () => setState(() => _tabIndex = 0),
          child: Text('GEB', style: GebTypography.display(28)),
        ),
        actions: <Widget>[
          ListenableBuilder(
            listenable: widget.cartViewModel,
            builder: (context, _) {
              final count = widget.cartViewModel.itemCount;
              return IconButton(
                tooltip: 'Bag',
                onPressed: () => setState(() => _tabIndex = 3),
                icon: Badge(
                  isLabelVisible: count > 0,
                  backgroundColor: GebColors.signal,
                  textColor: GebColors.ink,
                  label: Text(
                    '$count',
                    style: GebTypography.body(10.5, weight: FontWeight.w800),
                  ),
                  child: const Icon(Icons.shopping_bag_outlined),
                ),
              );
            },
          ),
        ],
      ),
      body: IndexedStack(
        index: _tabIndex,
        children: <Widget>[
          HomeView(
            viewModel: widget.catalogViewModel,
            onOpenProduct: _openProduct,
            onOpenShop: (catHandle) {
              if (catHandle != null) {
                widget.catalogViewModel.setSelectedCategory(catHandle);
              }
              setState(() => _tabIndex = 1);
            },
            onOpenStylist: () => setState(() => _tabIndex = 2),
          ),
          ShopView(
            viewModel: widget.catalogViewModel,
            onOpenProduct: _openProduct,
          ),
          ConciergeView(
            viewModel: widget.conciergeViewModel,
            catalogViewModel: widget.catalogViewModel,
            onOpenProduct: _openProduct,
          ),
          CartView(
            viewModel: widget.cartViewModel,
            catalogViewModel: widget.catalogViewModel,
            onStartShopping: () => setState(() => _tabIndex = 1),
            onProceedCheckout: _openCheckout,
          ),
          AccountView(viewModel: widget.accountViewModel),
        ],
      ),
      bottomNavigationBar: Container(
        decoration: const BoxDecoration(
          border: Border(top: BorderSide(color: GebColors.line)),
        ),
        child: ListenableBuilder(
          listenable: widget.cartViewModel,
          builder: (context, _) {
            final count = widget.cartViewModel.itemCount;
            return NavigationBar(
              backgroundColor: GebColors.ground,
              indicatorColor: GebColors.ink,
              selectedIndex: _tabIndex,
              onDestinationSelected: (idx) => setState(() => _tabIndex = idx),
              destinations: <NavigationDestination>[
                const NavigationDestination(
                  icon: Icon(Icons.home_outlined),
                  selectedIcon: Icon(Icons.home, color: GebColors.ground),
                  label: 'Home',
                ),
                const NavigationDestination(
                  icon: Icon(Icons.grid_view_outlined),
                  selectedIcon: Icon(Icons.grid_view, color: GebColors.ground),
                  label: 'Shop',
                ),
                const NavigationDestination(
                  icon: Icon(Icons.auto_awesome_outlined),
                  selectedIcon: Icon(
                    Icons.auto_awesome,
                    color: GebColors.signal,
                  ),
                  label: 'AI Stylist',
                ),
                NavigationDestination(
                  icon: Badge(
                    isLabelVisible: count > 0,
                    backgroundColor: GebColors.signal,
                    textColor: GebColors.ink,
                    label: Text('$count'),
                    child: const Icon(Icons.shopping_bag_outlined),
                  ),
                  selectedIcon: const Icon(
                    Icons.shopping_bag,
                    color: GebColors.ground,
                  ),
                  label: 'Bag',
                ),
                const NavigationDestination(
                  icon: Icon(Icons.person_outline),
                  selectedIcon: Icon(Icons.person, color: GebColors.ground),
                  label: 'Account',
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

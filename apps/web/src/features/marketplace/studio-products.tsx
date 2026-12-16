import type { StudioProduct } from './catalogue';
import s from './detail.module.css';
import { formatPkr } from './marketplace-locale';

export function StudioProducts({ products }: { products: readonly StudioProduct[] }) {
  if (!products.length) return null;

  return (
    <section className={s.products} aria-labelledby="studio-products-heading">
      <h2 id="studio-products-heading">Salon products</h2>
      <p>Sample retail prices. Products aren’t available to buy in this preview.</p>
      <ul className={s.productList}>
        {products.map(({ name, price }) => (
          <li className={s.productRow} key={name}>
            <span>{name}</span>
            <b className={s.menuPrice}>{formatPkr(price)}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}

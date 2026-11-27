import { PackageQueryState } from '../../components/package/PackageQueryState';
import { Link, useParams } from 'react-router-dom';
import { usePackage, usePackages } from '../../hooks/usePackages';
import { useListFilters } from '../../hooks/useListFilters';
import { PageHero, Pager } from '../../components/gym/GymUi';
import { PackageToolbar } from '../../components/package/PackageToolbar';
import { PackageSummary, displayPackagePrice } from '../../components/package/PackageSummary';

const GYMS = { text: 'Tất cả phòng Gym', to: '/gyms' };

export const PublicPackagesPage = () => {
  const { gymId = '' } = useParams();
  const { query, setFilter } = useListFilters('package_name');
  const packages = usePackages(gymId, query);
  return <>
    <PageHero crumbs={[GYMS, { text: 'Thông tin Gym', to: `/gyms/${gymId}` }, { text: 'Gói tập' }]} title="Gói tập tại Gym">
      <p className="pub-hero__lede">Chọn gói tập và xem thời hạn, giá cùng thông tin chi tiết.</p>
    </PageHero>
    <div className="pub-body">
      <PackageToolbar query={query} setFilter={setFilter} />
      <PackageQueryState pending={packages.isPending} error={packages.error} retry={packages.refetch} />
      {packages.data && !packages.isError && <>
        {!!packages.data.data.length && <div className="package-list">{packages.data.data.map(item => <article className="package-row" key={item.package_id}>
          <div className="package-row__summary"><PackageSummary item={item} /></div>
          <Link className="label pub-link" to={`/gyms/${gymId}/packages/${item.package_id}`}>Xem gói {item.package_name} <span aria-hidden="true">→</span></Link>
        </article>)}</div>}
        {!packages.data.data.length && <p className="pub-empty">Chưa có gói tập phù hợp.</p>}
        <Pager pagination={packages.data.pagination} onPage={page => setFilter('page', String(page))} />
      </>}
    </div>
  </>;
};
export const PublicPackagePage = () => {
  const { gymId = '', packageId = '' } = useParams();
  const item = usePackage(gymId, packageId);
  const crumbs = [GYMS, { text: 'Thông tin Gym', to: `/gyms/${gymId}` }, { text: 'Danh sách gói tập', to: `/gyms/${gymId}/packages` }];
  const data = item.data && !item.isError ? item.data : null;
  return <>
    <PageHero crumbs={[...crumbs, { text: data?.package_name ?? 'Gói tập' }]} kicker={data ? 'GÓI TẬP' : undefined} title={data?.package_name ?? (item.isPending ? undefined : 'Gói tập')} />
    <div className="pub-body">
      <PackageQueryState pending={item.isPending} error={item.error} retry={item.refetch} />
      {data && <div className="gym-detail-grid">
        <section className="pub-prose">
          <h2>Mô tả gói tập</h2>
          <p className="gym-preserve">{data.description || 'Chưa có mô tả cho gói tập này.'}</p>
          <p className="pub-note" role="status">Thanh toán mô phỏng để demo; không phát sinh tiền thật.</p>
          <div className="gym-actions pub-cta">
            <Link className="btn-primary" to={`/gyms/${gymId}/packages/${packageId}/checkout`}>Tiếp tục thanh toán demo</Link>
            <Link className="label pub-link" to={`/gyms/${gymId}`}>Xem thông tin liên hệ Gym</Link>
          </div>
        </section>
        <section className="pub-tape">
          <div className="pub-tape__head"><h2>Giá và thời hạn</h2><p className="label">{data.package_name}</p></div>
          <dl>
            <div className="pub-tape__row pub-tape__row--big"><dt className="label">Giá</dt><dd className="package-price">{displayPackagePrice(data.price)} <span>VND</span></dd></div>
            <div className="pub-tape__row pub-tape__row--big"><dt className="label">Thời hạn</dt><dd>{data.duration_days} ngày</dd></div>
          </dl>
        </section>
      </div>}
    </div>
  </>;
};

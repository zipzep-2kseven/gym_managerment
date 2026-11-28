import { useQuery } from '@tanstack/react-query';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { gymService } from '../../services/gym.service';
import { PageHero, Pager, QueryState, SafeImage } from '../../components/gym/GymUi';
import { useListFilters } from '../../hooks/useListFilters';
import { daNangLocations } from '../../data/daNangLocations';

export const GymDirectoryPage = () => {
  const { query, setFilter } = useListFilters('gym_name');
  const [, setParams] = useSearchParams();
  const landing = useLocation().pathname === '/';
  const gyms = useQuery({ queryKey: ['gyms', 'public', query], queryFn: () => gymService.gyms(query) });
  return <>
    <PageHero
      crumbs={landing ? [{ text: 'Trang chủ' }] : [{ text: 'Trang chủ', to: '/' }, { text: 'Phòng gym' }]}
      kicker="KHÔNG GIAN CỦA BẠN. NHỊP TẬP CỦA BẠN."
      title={landing ? <>Bắt đầu hành trình <em>tập luyện.</em></> : <>Khám phá <em>phòng Gym</em></>}
    >
      <p className="pub-hero__lede">Tìm phòng tập, khám phá huấn luyện viên và chọn nơi phù hợp với mục tiêu của bạn.</p>
    </PageHero>
    <div className="pub-body">
      <form className="gym-toolbar" onSubmit={event => { event.preventDefault(); const form = new FormData(event.currentTarget); setParams({ search: String(form.get('search') || ''), page: '1', sortBy: query.sortBy || 'gym_name' }); }}>
        <label className="form-group">Tên Gym hoặc địa chỉ<input className="form-input" name="search" defaultValue={query.search} key={query.search} placeholder="Tìm theo tên hoặc địa chỉ" /></label>
        <button className="btn-primary" type="submit">Tìm phòng tập</button>
        <label className="form-group">Sắp xếp<select className="form-input" value={query.sortBy} onChange={e => setFilter('sortBy', e.target.value)}><option value="gym_name">Tên Gym</option><option value="address">Địa chỉ</option><option value="created_at">Ngày tạo</option></select></label>
      </form>
      <nav className="location-quick-search" aria-label="Tìm nhanh Gym theo khu vực Đà Nẵng">
        <span className="label">Tìm nhanh theo khu vực</span>
        <div>{daNangLocations.map(location => <button type="button" className={query.search === location ? 'location-chip is-active' : 'location-chip'} key={location} onClick={() => setParams({ search: location, page: '1', sortBy: query.sortBy || 'gym_name' })}>{location.split(',')[0]}</button>)}</div>
      </nav>
      <QueryState pending={gyms.isPending} error={gyms.error} retry={gyms.refetch} />
      {gyms.data && !gyms.isError && <>
        {!!gyms.data.data.length && <div className="gym-directory">{gyms.data.data.map(gym => <article className="gym-list-item" key={gym.gym_id}>
          <SafeImage url={gym.logo_url} alt={gym.gym_name} />
          <div className="pub-row__main">
            <h2><Link to={`/gyms/${gym.gym_id}`}>{gym.gym_name}</Link></h2>
            <p>{gym.address}</p>
            {gym.phone && <p>Điện thoại: {gym.phone}</p>}
          </div>
          <div className="pub-row__side">
            {gym.opening_time && gym.closing_time && <>
              <p className="pub-row__value">{gym.opening_time.slice(0, 5)} – {gym.closing_time.slice(0, 5)}</p>
              <p className="label pub-row__note">Giờ mở / đóng cửa</p>
            </>}
            <Link className="label pub-link" to={`/gyms/${gym.gym_id}`}>Khám phá phòng tập <span aria-hidden="true">→</span></Link>
          </div>
        </article>)}</div>}
        {!gyms.data.data.length && <p className="gym-panel pub-empty">Chưa có Gym phù hợp. Hãy thử tên hoặc địa chỉ khác.</p>}
        <Pager pagination={gyms.data.pagination} onPage={page => setFilter('page', String(page))} />
      </>}
    </div>
  </>;
};

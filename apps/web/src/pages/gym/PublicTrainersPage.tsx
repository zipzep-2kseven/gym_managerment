import { ReviewPanel } from '../../components/review/ReviewPanel';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { gymService } from '../../services/gym.service';
import { PageHero, Pager, QueryState, SafeImage } from '../../components/gym/GymUi';
import { useListFilters } from '../../hooks/useListFilters';
export const availabilityLabel = { ACCEPTING: 'Đang nhận học viên', ALMOST_FULL: 'Sắp đủ học viên', NOT_ACCEPTING: 'Ngừng nhận học viên mới' };

const GYMS = { text: 'Tất cả phòng Gym', to: '/gyms' };

export const PublicTrainersPage = () => {
  const { gymId = '' } = useParams();
  const { query, setFilter } = useListFilters('full_name');
  const trainers = useQuery({ queryKey: ['gyms', 'public', gymId, 'trainers', query], queryFn: () => gymService.trainers(gymId, query) });
  return <>
    <PageHero crumbs={[GYMS, { text: 'Thông tin phòng Gym', to: `/gyms/${gymId}` }, { text: 'Đội ngũ PT' }]} title="Đội ngũ huấn luyện viên" />
    <div className="pub-body">
      <form className="gym-toolbar" onSubmit={e => { e.preventDefault(); setFilter('search', String(new FormData(e.currentTarget).get('search') || '')); }}>
        <label className="form-group">Tên PT hoặc chuyên môn<input className="form-input" name="search" defaultValue={query.search} /></label>
        <button className="btn-primary">Tìm PT</button>
        <label className="form-group">Sắp xếp<select className="form-input" value={query.sortBy} onChange={e => setFilter('sortBy', e.target.value)}><option value="full_name">Tên PT</option><option value="joined_at">Ngày gia nhập</option><option value="created_at">Ngày tạo</option></select></label>
      </form>
      <QueryState pending={trainers.isPending} error={trainers.error} retry={trainers.refetch} />
      {trainers.data && !trainers.isError && <>
        {!!trainers.data.data.length && <div className="gym-directory">{trainers.data.data.map(pt => <article className="gym-list-item" key={pt.gym_trainer_id}>
          <SafeImage url={pt.profile?.avatar_url || null} alt={pt.profile?.full_name || 'PT'} />
          <div className="pub-row__main">
            <h2><Link to={`/gyms/${gymId}/trainers/${pt.gym_trainer_id}`}>{pt.profile?.full_name || 'Huấn luyện viên'}</Link></h2>
            <p>{pt.specialization || 'Chưa cập nhật chuyên môn'}</p>
          </div>
          <div className="pub-row__side">
            <p className={pt.availability === 'NOT_ACCEPTING' ? 'pub-row__value pub-row__value--off' : 'pub-row__value'}>{availabilityLabel[pt.availability]}</p>
            <p className="label pub-row__note">{pt.experience_years ?? 'Chưa cập nhật'} năm kinh nghiệm</p>
          </div>
        </article>)}</div>}
        {!trainers.data.data.length && <p className="pub-empty">Chưa có PT phù hợp.</p>}
        <Pager pagination={trainers.data.pagination} onPage={page => setFilter('page', String(page))} />
      </>}
    </div>
  </>;
};
export const PublicTrainerPage = () => {
  const { gymId = '', trainerId = '' } = useParams();
  const pt = useQuery({ queryKey: ['gyms', 'public', gymId, 'trainers', trainerId], queryFn: () => gymService.trainer(gymId, trainerId) });
  const crumbs = [GYMS, { text: 'Thông tin phòng Gym', to: `/gyms/${gymId}` }, { text: 'Đội ngũ PT', to: `/gyms/${gymId}/trainers` }];
  if (!pt.data || pt.isError) return <>
    <PageHero crumbs={[...crumbs, { text: 'Huấn luyện viên' }]} title={pt.isPending ? undefined : 'Huấn luyện viên'} />
    <div className="pub-body"><QueryState pending={pt.isPending} error={pt.error} retry={pt.refetch} /></div>
  </>;
  const data = pt.data;
  const name = data.profile?.full_name || 'Huấn luyện viên';
  return <>
    <PageHero crumbs={[...crumbs, { text: name }]} title={name} media={<SafeImage url={data.profile?.avatar_url || null} alt={data.profile?.full_name || 'PT'} />}>
      <p className="pub-hero__lede">{data.specialization || 'Chưa cập nhật chuyên môn'}</p>
      <p className="label pub-hero__meta">{data.experience_years ?? 'Chưa cập nhật'} năm kinh nghiệm · {availabilityLabel[data.availability]}</p>
    </PageHero>
    <div className="pub-body">
      <div className="gym-detail-grid">
        <section className="pub-prose">
          <h2>Giới thiệu</h2>
          <p className="gym-preserve">{data.bio || 'Chưa cập nhật giới thiệu.'}</p>
        </section>
        <section className="pub-tape">
          <div className="pub-tape__head"><h2>Kết nối với PT</h2><p className="label">{name}</p></div>
          {data.social_links.length
            ? <ul className="pub-tape__links">{data.social_links.map(link => /^https?:\/\//i.test(link.url) && <li className="pub-tape__row" key={link.social_link_id}><a className="label pub-link" href={link.url} target="_blank" rel="noopener noreferrer">{link.platform}</a><span aria-hidden="true">↗</span></li>)}</ul>
            : <p className="pub-tape__row">Chưa cập nhật liên kết.</p>}
        </section>
      </div>
      <ReviewPanel key={`${gymId}-${trainerId}`} gymId={gymId} trainerId={trainerId} />
    </div>
  </>;
};

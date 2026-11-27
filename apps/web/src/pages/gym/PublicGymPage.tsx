import { ReviewPanel } from '../../components/review/ReviewPanel';
import { GymGallery } from '../../components/gym/GymGallery';
import { Link, useParams } from 'react-router-dom';
import { useGym } from '../../hooks/useGym';
import { PageHero, QueryState, SafeImage } from '../../components/gym/GymUi';

const GYMS = { text: 'Tất cả phòng Gym', to: '/gyms' };

export const PublicGymPage = () => {
  const { gymId = '' } = useParams();
  const gym = useGym(gymId);
  if (!gym.data || gym.isError) return <>
    <PageHero crumbs={[GYMS, { text: 'Phòng tập' }]} title={gym.isPending ? undefined : 'Phòng tập'} />
    <div className="pub-body"><QueryState pending={gym.isPending} error={gym.error} retry={gym.refetch} /></div>
  </>;
  const data = gym.data;
  return <>
    <PageHero crumbs={[GYMS, { text: data.gym_name }]} kicker="PHÒNG TẬP" title={data.gym_name} media={<SafeImage url={data.logo_url} alt={data.gym_name} />}>
      <p className="pub-hero__lede">{data.address}</p>
    </PageHero>
    <div className="pub-body">
      <div className="gym-detail-grid">
        <div className="pub-stack">
          <div className="gym-actions pub-cta">
            <Link className="btn-primary" to={`/gyms/${gymId}/packages`}>Đăng ký ngay</Link>
            <Link className="btn-secondary" to={`/gyms/${gymId}/consultation`}>Đăng ký tư vấn</Link>
          </div>
          <section className="pub-prose">
            <h2>Về phòng tập</h2>
            <p className="gym-preserve">{data.description || 'Phòng Gym chưa bổ sung mô tả.'}</p>
            <Link className="label pub-link" to={`/gyms/${gymId}/trainers`}>Khám phá đội ngũ PT <span aria-hidden="true">→</span></Link>
          </section>
        </div>
        <section className="pub-tape">
          <div className="pub-tape__head"><h2>Thông tin liên hệ</h2><p className="label">{data.gym_name}</p></div>
          <dl>
            <div className="pub-tape__row pub-tape__row--big"><dt className="label">Giờ mở / đóng cửa</dt><dd>{data.opening_time?.slice(0, 5) || 'Chưa cập nhật'} / {data.closing_time?.slice(0, 5) || 'Chưa cập nhật'}</dd></div>
            <div className="pub-tape__row"><dt className="label">Điện thoại</dt><dd>{data.phone || 'Chưa cập nhật'}</dd></div>
            <div className="pub-tape__row"><dt className="label">Email</dt><dd>{data.email || 'Chưa cập nhật'}</dd></div>
            <div className="pub-tape__row"><dt className="label">Tọa độ</dt><dd>{data.latitude ?? 'Chưa cập nhật'}, {data.longitude ?? 'Chưa cập nhật'}</dd></div>
          </dl>
        </section>
      </div>
      <GymGallery key={gymId} gymId={gymId} />
      <ReviewPanel key={`reviews-${gymId}`} gymId={gymId} />
    </div>
  </>;
};

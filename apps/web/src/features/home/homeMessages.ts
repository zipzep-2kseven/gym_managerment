const vi = {
  hero: {
    kicker: 'Nền tảng nhiều phòng gym',
    meta: 'Mỗi phòng gym vận hành riêng',
    title: ['Một nền tảng.', 'Nhiều phòng gym.', 'Một tài khoản.'],
    ledeLead: 'Multi-Gym là nền tảng chung cho nhiều phòng gym và chi nhánh.',
    lede: 'Bạn tạo tài khoản một lần, rồi đăng ký gói tập và đặt lịch PT tại từng phòng gym.',
    primaryNote: 'Bước 1 trên 3',
    primary: 'Tạo tài khoản',
    secondary: 'Xem các vai trò'
  },
  tape: {
    title: 'Bảng thông số',
    rows: [
      { label: 'Tài khoản cần tạo', value: '1' },
      { label: 'Vai trò', value: '5' },
      { label: 'Bước để thành hội viên', value: '3' },
      { label: 'Phạm vi quyền', value: 'Theo gym' }
    ]
  },
  stats: {
    title: 'Nền tảng qua bốn con số',
    items: [
      { value: '1', label: 'Tài khoản cho cả nền tảng' },
      { value: '5', label: 'Vai trò, từ Guest đến Admin' },
      { value: '3', label: 'Bước để thành hội viên' },
      { value: '2', label: 'Vai trò theo phòng gym: PT, Manager' }
    ]
  },
  roles: {
    kicker: 'Ai làm gì',
    title: { before: 'Năm ', accent: 'vai trò', after: '.' },
    aside: 'Vai trò thôi chưa đủ: mọi quyền với dữ liệu của một phòng gym đều được kiểm theo đúng phòng gym đó.',
    register: 'Tạo tài khoản',
    browse: 'Xem phòng gym',
    items: [
      {
        name: 'Guest',
        tag: 'Chưa đăng nhập',
        text: 'Xem danh sách phòng gym, gói tập và huấn luyện viên được công khai.',
        scope: 'Công khai',
        scopeNote: 'Không cần tài khoản'
      },
      {
        name: 'Customer',
        tag: 'Tự đăng ký',
        text: 'Xem phòng gym, đăng ký gói tập, đặt lịch PT và gửi báo cáo cho phòng gym.',
        scope: 'Toàn nền tảng',
        scopeNote: 'Hội viên theo từng phòng gym'
      },
      {
        name: 'PT',
        tag: 'Phòng gym cấp',
        text: 'Huấn luyện hội viên tại phòng gym được phân công; chỉ thấy lịch hẹn, khách và lịch làm việc của phòng gym đó. Không tự đăng ký: phòng gym cấp tài khoản hoặc gán quyền PT.',
        scope: 'Theo phòng gym',
        scopeNote: 'Phòng gym được phân công'
      },
      {
        name: 'Manager',
        tag: 'Được giao',
        text: 'Quản lý vận hành đúng một phòng gym được giao, không xem hay sửa dữ liệu của phòng gym khác. Không tự đăng ký: quản trị viên cấp tài khoản hoặc giao quyền.',
        scope: 'Theo phòng gym',
        scopeNote: 'Một phòng gym được giao'
      },
      {
        name: 'Admin',
        tag: 'Quản trị',
        text: 'Quản trị viên giám sát toàn bộ nền tảng.',
        scope: 'Toàn hệ thống',
        scopeNote: 'Mọi phòng gym'
      }
    ]
  },
  steps: {
    title: { before: 'Ba ', accent: 'bước', after: ' thành hội viên.' },
    aside: 'Tư cách hội viên gắn với phòng gym có gói tập bạn đăng ký.',
    labels: ['Tài khoản', 'Phòng gym', 'Hội viên']
  },
  cta: {
    kicker: 'Bắt đầu',
    title: ['Tạo tài khoản', 'một lần.'],
    text: 'Cần họ tên, email và mật khẩu. Số điện thoại có thể bổ sung sau trong hồ sơ.',
    button: 'Tạo tài khoản',
    signIn: 'Đã có tài khoản? Đăng nhập'
  }
};

const en: typeof vi = {
  hero: {
    kicker: 'A multi-gym platform',
    meta: 'Each gym runs on its own',
    title: ['One platform.', 'Many gyms.', 'One account.'],
    ledeLead: 'Multi-Gym is a shared platform for many gyms and branches.',
    lede: 'Create one account, then register packages and book PT sessions at each gym.',
    primaryNote: 'Step 1 of 3',
    primary: 'Create account',
    secondary: 'See the roles'
  },
  tape: {
    title: 'Spec sheet',
    rows: [
      { label: 'Accounts to create', value: '1' },
      { label: 'Roles', value: '5' },
      { label: 'Steps to membership', value: '3' },
      { label: 'Permission scope', value: 'Per gym' }
    ]
  },
  stats: {
    title: 'The platform in four numbers',
    items: [
      { value: '1', label: 'Account for the whole platform' },
      { value: '5', label: 'Roles, from Guest to Admin' },
      { value: '3', label: 'Steps to membership' },
      { value: '2', label: 'Roles tied to one gym: PT, Manager' }
    ]
  },
  roles: {
    kicker: 'Who does what',
    title: { before: 'Five ', accent: 'roles', after: '.' },
    aside: 'A role alone is not enough: every right over a gym’s data is checked against that specific gym.',
    register: 'Create account',
    browse: 'Browse gyms',
    items: [
      {
        name: 'Guest',
        tag: 'Not signed in',
        text: 'Browses the public listings of gyms, packages and trainers.',
        scope: 'Public',
        scopeNote: 'No account needed'
      },
      {
        name: 'Customer',
        tag: 'Self-registered',
        text: 'Browses gyms, registers packages, books PT sessions and sends reports to a gym.',
        scope: 'Platform-wide',
        scopeNote: 'Membership is per gym'
      },
      {
        name: 'PT',
        tag: 'Granted by a gym',
        text: 'Trains members at the assigned gym and sees only that gym’s appointments, clients and schedules. Not self-registered: a gym issues the account or grants the PT role.',
        scope: 'Per gym',
        scopeNote: 'The assigned gym'
      },
      {
        name: 'Manager',
        tag: 'Assigned',
        text: 'Runs exactly one assigned gym and cannot view or change another gym’s records. Not self-registered: an administrator issues the account or assigns the role.',
        scope: 'Per gym',
        scopeNote: 'One assigned gym'
      },
      {
        name: 'Admin',
        tag: 'Administration',
        text: 'Administrator overseeing the whole platform.',
        scope: 'System-wide',
        scopeNote: 'Every gym'
      }
    ]
  },
  steps: {
    title: { before: 'Three ', accent: 'steps', after: ' to membership.' },
    aside: 'Membership belongs to the gym whose package you register.',
    labels: ['Account', 'Gym', 'Membership']
  },
  cta: {
    kicker: 'Get started',
    title: ['Create one', 'account.'],
    text: 'Full name, email and password. You can add a phone number later in your profile.',
    button: 'Create account',
    signIn: 'Already have an account? Sign in'
  }
};

export const homeMessages = { vi, en };

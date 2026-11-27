const vi = {
  langLabel: 'Ngôn ngữ',
  nav: {
    label: 'Điều hướng chính',
    breadcrumb: 'Vị trí trang',
    home: 'Trang chủ',
    gyms: 'Phòng gym',
    roles: 'Vai trò',
    steps: 'Quy trình',
    account: 'Tài khoản',
    workspace: 'Khu làm việc',
    profile: 'Hồ sơ cá nhân',
    logout: 'Đăng xuất',
    skip: 'Đến nội dung chính',
    shortcuts: 'Lối tắt khu làm việc'
  },
  work: {
    dashboard: 'Tổng quan',
    ptProfile: 'Hồ sơ PT',
    myPt: 'PT và lịch tập',
    reports: 'Báo cáo sự cố',
    memberships: 'Thẻ hội viên',
    consultations: 'Yêu cầu tư vấn',
    managerReports: 'Xử lý báo cáo',
    managerPt: 'Quản lý lịch tập',
    managerGym: 'Quản lý Gym',
    adminGyms: 'Quản trị',
    adminReviews: 'Quản lý đánh giá',
    adminUsers: 'Quản lý tài khoản'
  },
  footer: {
    about: 'Nền tảng chung cho nhiều phòng gym và chi nhánh. Một tài khoản cho cả nền tảng; tư cách hội viên theo từng phòng gym.',
    platform: 'Nền tảng'
  },
  hero: {
    title: ['Một tài khoản.', 'Nhiều phòng gym.'],
    lede: 'Multi-Gym là nền tảng chung cho nhiều phòng gym và chi nhánh. Bạn tạo tài khoản một lần, rồi đăng ký gói tập và đặt lịch PT tại từng phòng gym.'
  },
  tabs: { label: 'Đăng nhập hoặc tạo tài khoản', login: 'Đăng nhập', register: 'Tạo tài khoản' },
  login: {
    title: 'Đăng nhập',
    submit: 'Đăng nhập',
    pending: 'Đang xử lý...',
    switchText: 'Chưa có tài khoản?',
    switchLink: 'Đăng ký ngay'
  },
  register: {
    title: 'Đăng ký tài khoản',
    submit: 'Đăng ký',
    pending: 'Đang tạo tài khoản...',
    switchText: 'Đã có tài khoản?',
    switchLink: 'Đăng nhập ngay'
  },
  fields: {
    email: 'Email',
    password: 'Mật khẩu',
    fullName: 'Họ và tên',
    fullNamePlaceholder: 'Nguyễn Văn A',
    phone: 'Số điện thoại',
    optional: '(Tùy chọn)',
    phoneHint: 'Định dạng Việt Nam: 03x, 05x, 07x, 08x, 09x',
    passwordHint: 'Từ 8-128 ký tự, ít nhất 1 chữ hoa và 1 chữ số'
  },
  errors: {
    emailEmpty: 'Email không được để trống.',
    emailRequired: 'Email là bắt buộc.',
    emailFormat: 'Email không đúng định dạng.',
    passwordEmpty: 'Mật khẩu không được để trống.',
    passwordRequired: 'Mật khẩu là bắt buộc.',
    passwordLength: 'Mật khẩu phải có từ 8 đến 128 ký tự.',
    passwordUpper: 'Mật khẩu phải chứa ít nhất 1 chữ cái viết hoa.',
    passwordDigit: 'Mật khẩu phải chứa ít nhất 1 chữ số.',
    nameRequired: 'Họ và tên là bắt buộc.',
    nameLength: 'Họ và tên phải có từ 2 đến 100 ký tự.',
    phoneFormat: 'Số điện thoại không đúng định dạng (VD: 0912345678 hoặc +84912345678).',
    invalidCredentials: 'Email hoặc mật khẩu không chính xác.',
    deactivated: 'Tài khoản của bạn đã bị vô hiệu hóa hoặc tạm khóa. Vui lòng liên hệ quản trị viên.',
    invalidData: 'Dữ liệu không hợp lệ. Vui lòng kiểm tra lại.',
    loginFailed: 'Đã xảy ra lỗi trong quá trình đăng nhập.',
    registerFailed: 'Đã xảy ra lỗi trong quá trình đăng ký.',
    network: 'Không thể kết nối đến máy chủ. Vui lòng thử lại sau.',
    untrustedOrigin: 'Địa chỉ web này chưa được phép đăng nhập; quản trị viên cần thêm địa chỉ vào danh sách nguồn được phép.',
    emailTakenField: 'Email này đã được sử dụng trong hệ thống.',
    emailTaken: 'Email này đã được sử dụng. Vui lòng chọn email khác hoặc đăng nhập.',
    phoneTakenField: 'Số điện thoại này đã được sử dụng trong hệ thống.',
    phoneTaken: 'Số điện thoại này đã được đăng ký. Vui lòng sử dụng số khác.'
  },
  oauth: {
    label: 'Đăng nhập bằng tài khoản khác',
    or: 'hoặc',
    continueWith: (provider: string) => `Tiếp tục với ${provider}`,
    disabled: 'Cách đăng nhập này chưa được bật.',
    finishing: 'Đang hoàn tất đăng nhập...',
    errors: {
      OAUTH_DENIED: 'Bạn đã từ chối cấp quyền nên chưa đăng nhập được.',
      OAUTH_FAILED: 'Đăng nhập qua Google hoặc Facebook không thành công. Vui lòng thử lại.',
      OAUTH_EMAIL_MISSING: 'Nhà cung cấp không trả về email. Hãy đăng nhập bằng email và mật khẩu.',
      OAUTH_EMAIL_UNVERIFIED: 'Email ở nhà cung cấp chưa được xác minh. Hãy xác minh email rồi thử lại.',
      OAUTH_NOT_CONFIGURED: 'Cách đăng nhập này chưa được bật.',
      ACCOUNT_DEACTIVATED: 'Tài khoản của bạn đã bị vô hiệu hóa hoặc tạm khóa. Vui lòng liên hệ quản trị viên.'
    }
  },
  steps: {
    title: 'Quy trình',
    items: [
      { name: 'Tạo tài khoản', text: 'Họ tên, email và mật khẩu. Số điện thoại không bắt buộc.' },
      { name: 'Chọn phòng gym', text: 'Xem phòng gym, gói tập và huấn luyện viên được công khai.' },
      { name: 'Đăng ký gói tập', text: 'Bạn thành hội viên của phòng gym có gói tập đó.' }
    ]
  },
  note: {
    title: 'PT và Manager',
    text: 'Hai vai trò này không tự đăng ký. Tài khoản do quản trị viên hoặc phòng gym cấp; nếu nhận mật khẩu tạm, bạn phải đổi mật khẩu ở lần đăng nhập đầu.'
  },
  password: {
    crumb: 'Đổi mật khẩu',
    title: ['Bảo mật', 'tài khoản.'],
    lede: 'Đặt mật khẩu mới cho tài khoản Multi-Gym của bạn.',
    noteTitle: 'Quy tắc mật khẩu',
    noteText: 'Từ 8 đến 128 ký tự, có ít nhất 1 chữ hoa và 1 chữ số.'
  }
};

export type Messages = typeof vi;
export type OAuthErrorCode = keyof Messages['oauth']['errors'];

const en: Messages = {
  langLabel: 'Language',
  nav: {
    label: 'Main navigation',
    breadcrumb: 'Breadcrumb',
    home: 'Home',
    gyms: 'Gyms',
    roles: 'Roles',
    steps: 'How it works',
    account: 'Account',
    workspace: 'Workspace',
    profile: 'Profile',
    logout: 'Sign out',
    skip: 'Skip to main content',
    shortcuts: 'Workspace shortcuts'
  },
  work: {
    dashboard: 'Overview',
    ptProfile: 'PT profile',
    myPt: 'PT and schedule',
    reports: 'Incident reports',
    memberships: 'Memberships',
    consultations: 'Consultation requests',
    managerReports: 'Handle reports',
    managerPt: 'Manage schedule',
    managerGym: 'Manage gym',
    adminGyms: 'Administration',
    adminReviews: 'Review moderation',
    adminUsers: 'Account management'
  },
  footer: {
    about: 'A shared platform for many gyms and branches. One account for the whole platform; membership is per gym.',
    platform: 'Platform'
  },
  hero: {
    title: ['One account.', 'Many gyms.'],
    lede: 'Multi-Gym is a shared platform for many gyms and branches. Create one account, then register packages and book PT sessions at each gym.'
  },
  tabs: { label: 'Sign in or create an account', login: 'Sign in', register: 'Create account' },
  login: {
    title: 'Sign in',
    submit: 'Sign in',
    pending: 'Working...',
    switchText: 'No account yet?',
    switchLink: 'Create one'
  },
  register: {
    title: 'Create account',
    submit: 'Create account',
    pending: 'Creating account...',
    switchText: 'Already have an account?',
    switchLink: 'Sign in'
  },
  fields: {
    email: 'Email',
    password: 'Password',
    fullName: 'Full name',
    fullNamePlaceholder: 'Nguyen Van A',
    phone: 'Phone number',
    optional: '(Optional)',
    phoneHint: 'Vietnamese format: 03x, 05x, 07x, 08x, 09x',
    passwordHint: '8-128 characters, at least 1 uppercase letter and 1 digit'
  },
  errors: {
    emailEmpty: 'Enter your email.',
    emailRequired: 'Email is required.',
    emailFormat: 'Enter a valid email address.',
    passwordEmpty: 'Enter your password.',
    passwordRequired: 'Password is required.',
    passwordLength: 'Password must be 8 to 128 characters.',
    passwordUpper: 'Password needs at least 1 uppercase letter.',
    passwordDigit: 'Password needs at least 1 digit.',
    nameRequired: 'Full name is required.',
    nameLength: 'Full name must be 2 to 100 characters.',
    phoneFormat: 'Enter a valid phone number (e.g. 0912345678 or +84912345678).',
    invalidCredentials: 'Wrong email or password.',
    deactivated: 'Your account has been deactivated or suspended. Contact an administrator.',
    invalidData: 'Some details are invalid. Check them and try again.',
    loginFailed: 'Something went wrong while signing in.',
    registerFailed: 'Something went wrong while creating the account.',
    network: 'Cannot reach the server. Try again later.',
    untrustedOrigin: 'This web address is not allowed to sign in yet; the administrator must add it to the allowed origins.',
    emailTakenField: 'This email is already in use.',
    emailTaken: 'This email is already in use. Use another email or sign in.',
    phoneTakenField: 'This phone number is already in use.',
    phoneTaken: 'This phone number is already registered. Use another number.'
  },
  oauth: {
    label: 'Sign in with another account',
    or: 'or',
    continueWith: (provider: string) => `Continue with ${provider}`,
    disabled: 'This sign-in method is not enabled yet.',
    finishing: 'Finishing sign-in...',
    errors: {
      OAUTH_DENIED: 'You declined access, so you are not signed in.',
      OAUTH_FAILED: 'Signing in with Google or Facebook failed. Try again.',
      OAUTH_EMAIL_MISSING: 'The provider did not share an email. Sign in with email and password instead.',
      OAUTH_EMAIL_UNVERIFIED: 'Your email is not verified with the provider. Verify it and try again.',
      OAUTH_NOT_CONFIGURED: 'This sign-in method is not enabled yet.',
      ACCOUNT_DEACTIVATED: 'Your account has been deactivated or suspended. Contact an administrator.'
    }
  },
  steps: {
    title: 'How it works',
    items: [
      { name: 'Create account', text: 'Full name, email and password. Phone number is optional.' },
      { name: 'Pick a gym', text: 'Browse the public gyms, packages and trainers.' },
      { name: 'Register a package', text: 'You become a member of the gym that offers it.' }
    ]
  },
  note: {
    title: 'PTs and Managers',
    text: 'These roles are not self-registered. An administrator or a gym issues the account; if you receive a temporary password, you must change it at first sign-in.'
  },
  password: {
    crumb: 'Change password',
    title: ['Account', 'security.'],
    lede: 'Set a new password for your Multi-Gym account.',
    noteTitle: 'Password rules',
    noteText: '8 to 128 characters, with at least 1 uppercase letter and 1 digit.'
  }
};

export const messages = { vi, en };
export type Lang = keyof typeof messages;

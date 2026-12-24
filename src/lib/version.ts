// 앱 버전은 package.json 한 곳에서만 관리한다.
import pkg from '../../package.json';

export const APP_VERSION: string = typeof pkg?.version === 'string' ? pkg.version : '0.0.0';

import { registerWebModule, NativeModule } from 'expo';

// YadoubCaptureModule is not available on the web platform.
class YadoubCaptureModule extends NativeModule<{}> {}

export default registerWebModule(YadoubCaptureModule, 'YadoubCaptureModule');

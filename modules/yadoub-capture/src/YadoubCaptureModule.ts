import { NativeModule, requireNativeModule } from 'expo';

declare class YadoubCaptureModule extends NativeModule<{}> {
  setValueAsync(value: string): Promise<void>;
}

export default requireNativeModule<YadoubCaptureModule>('YadoubCapture');

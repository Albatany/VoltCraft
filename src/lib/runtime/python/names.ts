/** Modules a sketch may import, and what each one brings. The checker reads this list, and `lib.ts` keeps to it. */
const list = (s: string) => s.split(' ');
export const NAMES: Readonly<Record<string, readonly string[]>> = {
  gpiozero: list('LED PWMLED RGBLED Buzzer TonalBuzzer Button RotaryEncoder MotionSensor DistanceSensor Servo AngularServo Motor Robot MCP3008 OutputDevice DigitalOutputDevice PWMOutputDevice InputDevice DigitalInputDevice LEDBoard LEDBarGraph LEDCharDisplay TrafficLights'),
  'RPi.GPIO': list('BCM BOARD OUT IN HIGH LOW PUD_UP PUD_DOWN PUD_OFF RISING FALLING BOTH setmode setwarnings setup output input PWM cleanup add_event_detect remove_event_detect event_detected wait_for_edge'),
  time: list('sleep time monotonic perf_counter strftime ctime'),
  math: list('pi e tau inf sin cos tan asin acos atan atan2 sqrt pow exp log log10 log2 floor ceil fabs hypot degrees radians trunc isnan'),
  random: list('random randint uniform choice shuffle sample randrange seed'),
  datetime: list('datetime'),
  signal: list('pause'),
  board: [...Array.from({ length: 28 }, (_, i) => `D${i}`), 'SDA', 'SCL', 'I2C'],
  busio: list('I2C'),
  neopixel: list('NeoPixel GRB RGB'),
  adafruit_dht: list('DHT11 DHT22'),
  'RPLCD.i2c': list('CharLCD'),
  w1thermsensor: list('W1ThermSensor'),
  mpu6050: list('mpu6050'),
  mfrc522: list('SimpleMFRC522'),
  tm1637: list('TM1637'),
  adafruit_vl53l0x: list('VL53L0X'),
  adafruit_bmp280: list('Adafruit_BMP280_I2C'),
  adafruit_bh1750: list('BH1750'),
  adafruit_mlx90614: list('MLX90614'),
  adafruit_tcs34725: list('TCS34725'),
  adafruit_ina219: list('INA219'),
  'luma.core.interface.serial': list('i2c'),
  'luma.core.render': list('canvas'),
  'luma.oled.device': list('ssd1306'),
};
export const BUILTINS = list('print input len range int float str repr bool list tuple dict abs min max sum round sorted reversed enumerate zip any all type chr ord hex bin divmod pow');
/** Kinds of trouble an `except` can name. */
export const TROUBLE = list('Exception KeyboardInterrupt ValueError TypeError ZeroDivisionError IndexError KeyError AttributeError NameError RuntimeError OSError');

import sherpa_onnx,numpy as np,sys,json,time,os
NT=2
D='st/sherpa-onnx-supertonic-3-tts-int8-2026-05-11/'
def tts():
    return sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(supertonic=sherpa_onnx.OfflineTtsSupertonicModelConfig(duration_predictor=D+'duration_predictor.int8.onnx',text_encoder=D+'text_encoder.int8.onnx',vector_estimator=D+'vector_estimator.int8.onnx',vocoder=D+'vocoder.int8.onnx',tts_json=D+'tts.json',unicode_indexer=D+'unicode_indexer.bin',voice_style=D+'voice.bin'),num_threads=NT)))
def say(t,text,lang,sid,speed=1.15,steps=12):
    g=sherpa_onnx.GenerationConfig();g.sid=sid;g.num_steps=steps;g.speed=speed;g.extra['lang']=lang
    a=t.generate(text,g);return np.array(a.samples,dtype=np.float32),a.sample_rate

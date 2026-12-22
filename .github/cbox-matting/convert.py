import sys, onnx, numpy as np, hashlib
from onnx import TensorProto as T, numpy_helper, AttributeProto as A
src,dst=sys.argv[1:3]
model=onnx.load(src)
def tensor(t):
 if t.data_type==T.FLOAT16:
  v=numpy_helper.to_array(t).astype(np.float32)
  t.CopyFrom(numpy_helper.from_array(v,name=t.name))
def typ(t):
 if t.HasField('tensor_type') and t.tensor_type.elem_type==T.FLOAT16:t.tensor_type.elem_type=T.FLOAT
 if t.HasField('sequence_type'):typ(t.sequence_type.elem_type)
 if t.HasField('optional_type'):typ(t.optional_type.elem_type)
def graph(g):
 for v in list(g.input)+list(g.output)+list(g.value_info):typ(v.type)
 for t in g.initializer:tensor(t)
 for n in g.node:
  for a in n.attribute:
   if n.op_type=='Cast' and a.name=='to' and a.i==T.FLOAT16:a.i=T.FLOAT
   if a.type==A.TENSOR:tensor(a.t)
   if a.type==A.TENSORS:
    for t in a.tensors:tensor(t)
   if a.type==A.GRAPH:graph(a.g)
   if a.type==A.GRAPHS:
    for sub in a.graphs:graph(sub)
graph(model.graph)
onnx.checker.check_model(model)
onnx.save(model,dst)
print('converted',dst,hashlib.file_digest(open(dst,'rb'),'sha256').hexdigest(),flush=True)

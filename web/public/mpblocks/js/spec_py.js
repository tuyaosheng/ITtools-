// 自动生成，不要手改：node scripts/mpblocks-spec-py.mjs（数据来自本机 Mind+ 2.0.7 的 Python 积木模式：行空板 M10、pinpong、MQTT-py、DHT、舵机、超声波、灯带、RFID/NFC）
window.MP_SPEC_PY = {
 "blocks": [
  {
   "type": "control_wait",
   "cat": "control",
   "colour": "#FFAB19",
   "icon": false,
   "shape": "stack",
   "lines": [
    {
     "text": "等待 %1 秒",
     "args": [
      {
       "type": "input_value",
       "name": "DURATION",
       "shadow": {
        "type": "math_positive_number",
        "fields": {
         "NUM": "1"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "control_wait_until",
   "cat": "control",
   "colour": "#FFAB19",
   "icon": false,
   "shape": "stack",
   "lines": [
    {
     "text": "等待直到 %1",
     "args": [
      {
       "type": "input_value",
       "name": "CONDITION"
      }
     ]
    }
   ]
  },
  {
   "type": "control_forever",
   "cat": "control",
   "colour": "#FFAB19",
   "icon": false,
   "shape": "c_end",
   "lines": [
    {
     "text": "循环执行",
     "args": []
    },
    {
     "text": "%1",
     "args": [
      {
       "type": "input_statement",
       "name": "SUBSTACK"
      }
     ]
    }
   ]
  },
  {
   "type": "control_repeat",
   "cat": "control",
   "colour": "#FFAB19",
   "icon": false,
   "shape": "c",
   "lines": [
    {
     "text": "重复执行 %1 次",
     "args": [
      {
       "type": "input_value",
       "name": "TIMES",
       "shadow": {
        "type": "math_whole_number",
        "fields": {
         "NUM": "10"
        }
       }
      }
     ]
    },
    {
     "text": "%1",
     "args": [
      {
       "type": "input_statement",
       "name": "SUBSTACK"
      }
     ]
    }
   ]
  },
  {
   "type": "control_repeat_until",
   "cat": "control",
   "colour": "#FFAB19",
   "icon": false,
   "shape": "c",
   "lines": [
    {
     "text": "重复执行直到 %1",
     "args": [
      {
       "type": "input_value",
       "name": "CONDITION"
      }
     ]
    },
    {
     "text": "%1",
     "args": [
      {
       "type": "input_statement",
       "name": "SUBSTACK"
      }
     ]
    }
   ]
  },
  {
   "type": "control_if_else_special",
   "cat": "control",
   "colour": "#FFAB19",
   "icon": true,
   "shape": "c",
   "lines": [
    {
     "text": "如果 %1 那么",
     "args": [
      {
       "type": "input_value",
       "name": "IF0"
      }
     ]
    },
    {
     "text": "%1",
     "args": [
      {
       "type": "input_statement",
       "name": "DO0"
      }
     ]
    }
   ]
  },
  {
   "type": "control_if_else",
   "cat": "control",
   "colour": "#FFAB19",
   "icon": false,
   "shape": "c",
   "lines": [
    {
     "text": "如果 %1 那么执行",
     "args": [
      {
       "type": "input_value",
       "name": "CONDITION"
      }
     ]
    },
    {
     "text": "%1",
     "args": [
      {
       "type": "input_statement",
       "name": "SUBSTACK"
      }
     ]
    },
    {
     "text": "否则",
     "args": []
    },
    {
     "text": "%1",
     "args": [
      {
       "type": "input_statement",
       "name": "SUBSTACK2"
      }
     ]
    }
   ]
  },
  {
   "type": "control_loop_breakcontinue",
   "cat": "control",
   "colour": "#FFAB19",
   "icon": false,
   "shape": "stack",
   "lines": [
    {
     "text": "%1",
     "args": [
      {
       "type": "field_dropdown",
       "name": "LIST1",
       "options": [
        [
         "中断循环",
         "break"
        ],
        [
         "继续下一次循环",
         "continue"
        ]
       ],
       "value": "break"
      }
     ]
    }
   ]
  },
  {
   "type": "control_for",
   "cat": "control",
   "colour": "#FFAB19",
   "icon": false,
   "shape": "c",
   "lines": [
    {
     "text": "使用 %1 从范围 %2 到 %3 每隔 %4",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my variable"
      },
      {
       "type": "input_value",
       "name": "MIN",
       "shadow": {
        "type": "math_integer",
        "fields": {
         "NUM": "1"
        }
       }
      },
      {
       "type": "input_value",
       "name": "MAX",
       "shadow": {
        "type": "math_integer",
        "fields": {
         "NUM": "10"
        }
       }
      },
      {
       "type": "input_value",
       "name": "STEP",
       "shadow": {
        "type": "math_integer",
        "fields": {
         "NUM": "1"
        }
       }
      }
     ]
    },
    {
     "text": "%1",
     "args": [
      {
       "type": "input_statement",
       "name": "SUBSTACK"
      }
     ]
    }
   ]
  },
  {
   "type": "control_for_from_sequence",
   "cat": "control",
   "colour": "#FFAB19",
   "icon": false,
   "shape": "c",
   "lines": [
    {
     "text": "使用 %1 从序列 %2",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my variable"
      },
      {
       "type": "input_value",
       "name": "SEQUENCE",
       "shadow": {
        "type": "list_init",
        "fields": {},
        "symbol": "[]"
       }
      }
     ]
    },
    {
     "text": "%1",
     "args": [
      {
       "type": "input_statement",
       "name": "SUBSTACK"
      }
     ]
    }
   ]
  },
  {
   "type": "control_try_except",
   "cat": "control_more",
   "colour": "#FFAB19",
   "icon": false,
   "shape": "c",
   "lines": [
    {
     "text": "try",
     "args": []
    },
    {
     "text": "%1",
     "args": [
      {
       "type": "input_statement",
       "name": "SUBSTACK"
      }
     ]
    },
    {
     "text": "except",
     "args": []
    },
    {
     "text": "%1",
     "args": [
      {
       "type": "input_statement",
       "name": "SUBSTACK2"
      }
     ]
    }
   ]
  },
  {
   "type": "control_try_except_finally",
   "cat": "control_more",
   "colour": "#FFAB19",
   "icon": false,
   "shape": "c",
   "lines": [
    {
     "text": "try",
     "args": []
    },
    {
     "text": "%1",
     "args": [
      {
       "type": "input_statement",
       "name": "SUBSTACK"
      }
     ]
    },
    {
     "text": "except",
     "args": []
    },
    {
     "text": "%1",
     "args": [
      {
       "type": "input_statement",
       "name": "SUBSTACK2"
      }
     ]
    },
    {
     "text": "finally",
     "args": []
    },
    {
     "text": "%1",
     "args": [
      {
       "type": "input_statement",
       "name": "SUBSTACK3"
      }
     ]
    }
   ]
  },
  {
   "type": "operator_add",
   "cat": "operators",
   "colour": "#59C059",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "%1 + %2",
     "args": [
      {
       "type": "input_value",
       "name": "NUM1",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": ""
        }
       }
      },
      {
       "type": "input_value",
       "name": "NUM2",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": ""
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "operator_subtract",
   "cat": "operators",
   "colour": "#59C059",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "%1 - %2",
     "args": [
      {
       "type": "input_value",
       "name": "NUM1",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": ""
        }
       }
      },
      {
       "type": "input_value",
       "name": "NUM2",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": ""
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "operator_multiply",
   "cat": "operators",
   "colour": "#59C059",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "%1 * %2",
     "args": [
      {
       "type": "input_value",
       "name": "NUM1",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": ""
        }
       }
      },
      {
       "type": "input_value",
       "name": "NUM2",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": ""
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "operator_divide",
   "cat": "operators",
   "colour": "#59C059",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "%1 / %2",
     "args": [
      {
       "type": "input_value",
       "name": "NUM1",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": ""
        }
       }
      },
      {
       "type": "input_value",
       "name": "NUM2",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": ""
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "operator_lt",
   "cat": "operators",
   "colour": "#59C059",
   "icon": false,
   "shape": "boolean",
   "lines": [
    {
     "text": "%1 < %2",
     "args": [
      {
       "type": "input_value",
       "name": "OPERAND1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "OPERAND2",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "operator_lt_equals",
   "cat": "operators",
   "colour": "#59C059",
   "icon": false,
   "shape": "boolean",
   "lines": [
    {
     "text": "%1 <= %2",
     "args": [
      {
       "type": "input_value",
       "name": "OPERAND1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "OPERAND2",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "operator_equals",
   "cat": "operators",
   "colour": "#59C059",
   "icon": false,
   "shape": "boolean",
   "lines": [
    {
     "text": "%1 = %2",
     "args": [
      {
       "type": "input_value",
       "name": "OPERAND1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "OPERAND2",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "operator_gt_equals",
   "cat": "operators",
   "colour": "#59C059",
   "icon": false,
   "shape": "boolean",
   "lines": [
    {
     "text": "%1 >= %2",
     "args": [
      {
       "type": "input_value",
       "name": "OPERAND1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "OPERAND2",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "operator_gt",
   "cat": "operators",
   "colour": "#59C059",
   "icon": false,
   "shape": "boolean",
   "lines": [
    {
     "text": "%1 > %2",
     "args": [
      {
       "type": "input_value",
       "name": "OPERAND1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "OPERAND2",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "operator_and",
   "cat": "operators",
   "colour": "#59C059",
   "icon": false,
   "shape": "boolean",
   "lines": [
    {
     "text": "%1 与 %2",
     "args": [
      {
       "type": "input_value",
       "name": "OPERAND1"
      },
      {
       "type": "input_value",
       "name": "OPERAND2"
      }
     ]
    }
   ]
  },
  {
   "type": "operator_or",
   "cat": "operators",
   "colour": "#59C059",
   "icon": false,
   "shape": "boolean",
   "lines": [
    {
     "text": "%1 或 %2",
     "args": [
      {
       "type": "input_value",
       "name": "OPERAND1"
      },
      {
       "type": "input_value",
       "name": "OPERAND2"
      }
     ]
    }
   ]
  },
  {
   "type": "operator_not",
   "cat": "operators",
   "colour": "#59C059",
   "icon": false,
   "shape": "boolean",
   "lines": [
    {
     "text": "非 %1",
     "args": [
      {
       "type": "input_value",
       "name": "OPERAND"
      }
     ]
    }
   ]
  },
  {
   "type": "control_truefalse",
   "cat": "operators",
   "colour": "#59C059",
   "icon": false,
   "shape": "boolean",
   "lines": [
    {
     "text": "%1",
     "args": [
      {
       "type": "field_dropdown",
       "name": "LIST1",
       "options": [
        [
         "真",
         "true"
        ],
        [
         "假",
         "false"
        ]
       ],
       "value": "true"
      }
     ]
    }
   ]
  },
  {
   "type": "control_none",
   "cat": "operators",
   "colour": "#59C059",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "空",
     "args": []
    }
   ]
  },
  {
   "type": "operator_lengthnew",
   "cat": "operators",
   "colour": "#59C059",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "长度 %1",
     "args": [
      {
       "type": "input_value",
       "name": "STRING",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "apple"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "operator_maxmin",
   "cat": "operators",
   "colour": "#59C059",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "%1 %2",
     "args": [
      {
       "type": "field_dropdown",
       "name": "LIST1",
       "options": [
        [
         "最大值",
         "max"
        ],
        [
         "最小值",
         "min"
        ]
       ],
       "value": "max"
      },
      {
       "type": "input_value",
       "name": "STRING",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "apple"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "operator_nums_caculate",
   "cat": "operators_more",
   "colour": "#59C059",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "%1 %2 %3",
     "args": [
      {
       "type": "input_value",
       "name": "NUM1",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "1"
        }
       }
      },
      {
       "type": "field_dropdown",
       "name": "OPERATOR",
       "options": [
        [
         "**",
         "**"
        ],
        [
         "|",
         "|"
        ],
        [
         "&",
         "&"
        ],
        [
         "^",
         "^"
        ],
        [
         "<<",
         "<<"
        ],
        [
         ">>",
         ">>"
        ]
       ],
       "value": "**"
      },
      {
       "type": "input_value",
       "name": "NUM2",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "1"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "operator_value_is_true",
   "cat": "operators_more",
   "colour": "#59C059",
   "icon": false,
   "shape": "boolean",
   "lines": [
    {
     "text": "%1 为真？",
     "args": [
      {
       "type": "input_value",
       "name": "OPERAND1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "operator_value_type",
   "cat": "operators_more",
   "colour": "#59C059",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "%1 的类型",
     "args": [
      {
       "type": "input_value",
       "name": "OPERAND1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "operator_value_type_is",
   "cat": "operators_more",
   "colour": "#59C059",
   "icon": false,
   "shape": "boolean",
   "lines": [
    {
     "text": "%1 的类型为 %2 ？",
     "args": [
      {
       "type": "input_value",
       "name": "OPERAND1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "field_dropdown",
       "name": "LIST1",
       "options": [
        [
         "整数(int)",
         "int"
        ],
        [
         "浮点数(float)",
         "float"
        ],
        [
         "bool",
         "bool"
        ],
        [
         "str",
         "str"
        ],
        [
         "list",
         "list"
        ],
        [
         "tuple",
         "tuple"
        ],
        [
         "set",
         "set"
        ],
        [
         "dict",
         "dict"
        ],
        [
         "bytes",
         "bytes"
        ],
        [
         "bytearray",
         "bytearray"
        ],
        [
         "complex",
         "complex"
        ]
       ],
       "value": "int"
      }
     ]
    }
   ]
  },
  {
   "type": "operator_caculate_result",
   "cat": "operators_more",
   "colour": "#59C059",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "计算表达式 %1 的结果",
     "args": [
      {
       "type": "input_value",
       "name": "OPERAND1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_num_input",
   "cat": "numbers",
   "colour": "#FF8C1A",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "数字 %1",
     "args": [
      {
       "type": "input_value",
       "name": "NUM1",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_mathop_specially",
   "cat": "numbers",
   "colour": "#FF8C1A",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "%1 转换为 %2",
     "args": [
      {
       "type": "input_value",
       "name": "NUM",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "-3"
        },
        "quote": false
       }
      },
      {
       "type": "field_dropdown",
       "name": "OPERATOR",
       "options": [
        [
         "整数(int)",
         "int"
        ],
        [
         "浮点数(float)",
         "float"
        ]
       ],
       "value": "int"
      }
     ]
    }
   ]
  },
  {
   "type": "data_special_num",
   "cat": "numbers",
   "colour": "#FF8C1A",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "常数 %1",
     "args": [
      {
       "type": "field_dropdown",
       "name": "OPERATOR",
       "options": [
        [
         "π",
         "π"
        ],
        [
         "e",
         "e"
        ],
        [
         "φ",
         "φ"
        ],
        [
         "sqrt(2)",
         "sqrt(2)"
        ],
        [
         "sqrt(½)",
         "sqrt(½)"
        ],
        [
         "∞",
         "∞"
        ]
       ],
       "value": "π"
      }
     ]
    }
   ]
  },
  {
   "type": "data_nums_type",
   "cat": "numbers",
   "colour": "#FF8C1A",
   "icon": false,
   "shape": "boolean",
   "lines": [
    {
     "text": "%1 %2 ？",
     "args": [
      {
       "type": "input_value",
       "name": "NUM1",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "1"
        }
       }
      },
      {
       "type": "field_dropdown",
       "name": "OPERATOR",
       "options": [
        [
         "是偶数",
         "is even"
        ],
        [
         "是奇数",
         "is odd"
        ],
        [
         "是整数",
         "is int"
        ],
        [
         "为正",
         "is positive"
        ],
        [
         "为负",
         "is negative"
        ]
       ],
       "value": "is even"
      }
     ]
    }
   ]
  },
  {
   "type": "data_mathop",
   "cat": "numbers",
   "colour": "#FF8C1A",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "%1 %2",
     "args": [
      {
       "type": "field_dropdown",
       "name": "OPERATOR",
       "options": [
        [
         "绝对值",
         "abs"
        ],
        [
         "向下取整",
         "floor"
        ],
        [
         "向上取整",
         "ceiling"
        ],
        [
         "四舍五入",
         "round"
        ],
        [
         "平方根",
         "sqrt"
        ],
        [
         "正弦(sin)",
         "sin"
        ],
        [
         "余弦(cos)",
         "cos"
        ],
        [
         "正切(tan)",
         "tan"
        ],
        [
         " 反正弦(asin)",
         "asin"
        ],
        [
         " 反余弦(acos)",
         "acos"
        ],
        [
         "反正切(atan)",
         "atan"
        ],
        [
         "ln",
         "ln"
        ],
        [
         "log",
         "log"
        ],
        [
         "e ^",
         "e ^"
        ],
        [
         "10 ^",
         "10 ^"
        ],
        [
         "-",
         "-"
        ],
        [
         "int",
         "int"
        ],
        [
         "float",
         "float"
        ]
       ],
       "value": "abs"
      },
      {
       "type": "input_value",
       "name": "NUM",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "-3"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_save2decimal",
   "cat": "numbers",
   "colour": "#FF8C1A",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "%1 保留 %2 位小数",
     "args": [
      {
       "type": "input_value",
       "name": "NUM1",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0.123456"
        }
       }
      },
      {
       "type": "input_value",
       "name": "NUM2",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "2"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_list_caculate",
   "cat": "numbers",
   "colour": "#FF8C1A",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "%1 %2",
     "args": [
      {
       "type": "field_dropdown",
       "name": "OPERATOR",
       "options": [
        [
         "列表中的数的总和",
         "sum of the numbers in the list"
        ],
        [
         "列表中的最小值",
         "minimum value in list"
        ],
        [
         "列表中的最大值",
         "maximum value in the list"
        ],
        [
         "列表中的平均数",
         "average in list"
        ],
        [
         "列表中位数",
         "number of digits in the list"
        ],
        [
         "列表中的众数",
         "list mode"
        ],
        [
         "列表中的标准差",
         "standard deviation in the list"
        ],
        [
         "列表中的随机项",
         "random item of list"
        ]
       ],
       "value": "sum of the numbers in the list"
      },
      {
       "type": "input_value",
       "name": "OPERAND1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "symbol": "[]",
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_random_decimal",
   "cat": "numbers",
   "colour": "#FF8C1A",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "随机小数",
     "args": []
    }
   ]
  },
  {
   "type": "data_random",
   "cat": "numbers",
   "colour": "#FF8C1A",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "在 %1 到 %2 间取随机 %3",
     "args": [
      {
       "type": "input_value",
       "name": "FROM",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "1"
        }
       }
      },
      {
       "type": "input_value",
       "name": "TO",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "10"
        }
       }
      },
      {
       "type": "field_dropdown",
       "name": "TYPE",
       "options": [
        [
         "整数",
         "Integer"
        ],
        [
         "小数",
         "Decimal"
        ]
       ],
       "value": "Integer"
      }
     ]
    }
   ]
  },
  {
   "type": "data_mod",
   "cat": "numbers",
   "colour": "#FF8C1A",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "%1 除以 %2 的余数",
     "args": [
      {
       "type": "input_value",
       "name": "NUM1",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "6"
        }
       }
      },
      {
       "type": "input_value",
       "name": "NUM2",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "4"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_quotient_int",
   "cat": "numbers",
   "colour": "#FF8C1A",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "%1 ÷ %2 商的整数部分",
     "args": [
      {
       "type": "input_value",
       "name": "NUM1",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "64"
        }
       }
      },
      {
       "type": "input_value",
       "name": "NUM2",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "10"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_map",
   "cat": "numbers",
   "colour": "#FF8C1A",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "映射 %1 从[ %2 , %3 ] 到[ %4 , %5 ]",
     "args": [
      {
       "type": "input_value",
       "name": "VALUE",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "FROMLOW",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "FROMHIGH",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "1023"
        }
       }
      },
      {
       "type": "input_value",
       "name": "TOLOW",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "TOHIGH",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "255"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_constrain",
   "cat": "numbers",
   "colour": "#FF8C1A",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "约束 %1 介于(最小值) %2 和(最大值) %3 之间",
     "args": [
      {
       "type": "input_value",
       "name": "VALUE",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "MIN",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "MAX",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "100"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_bin_negation",
   "cat": "numbers_more",
   "colour": "#FF8C1A",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "二进制取反 %1",
     "args": [
      {
       "type": "input_value",
       "name": "NUM1",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "60"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_int_to_string",
   "cat": "numbers_more",
   "colour": "#FF8C1A",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "10进制整数 %1 转化为 %2 字符串",
     "args": [
      {
       "type": "input_value",
       "name": "NUM1",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "10"
        }
       }
      },
      {
       "type": "field_dropdown",
       "name": "OPERATOR",
       "options": [
        [
         "十六进制",
         "hex"
        ],
        [
         "二进制",
         "binary"
        ],
        [
         "八进制",
         "octal"
        ]
       ],
       "value": "hex"
      }
     ]
    }
   ]
  },
  {
   "type": "data_binstr_to_int",
   "cat": "numbers_more",
   "colour": "#FF8C1A",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "%1 字符串 %2 转化为10进制整数",
     "args": [
      {
       "type": "field_dropdown",
       "name": "OPERATOR",
       "options": [
        [
         "十六进制",
         "hex"
        ],
        [
         "二进制",
         "binary"
        ],
        [
         "八进制",
         "octal"
        ]
       ],
       "value": "hex"
      },
      {
       "type": "input_value",
       "name": "OPERAND1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "0xa5"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_int_to_byte",
   "cat": "numbers_more",
   "colour": "#FF8C1A",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "10进制整数 %1 转化为 %2 字节",
     "args": [
      {
       "type": "input_value",
       "name": "NUM1",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "11"
        }
       }
      },
      {
       "type": "field_dropdown",
       "name": "OPERATOR",
       "options": [
        [
         "2",
         "2"
        ],
        [
         "4",
         "4"
        ]
       ],
       "value": "2"
      }
     ]
    }
   ]
  },
  {
   "type": "data_int_to_ascii",
   "cat": "numbers_more",
   "colour": "#FF8C1A",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "整数 %1 转换为ASCII单字符",
     "args": [
      {
       "type": "input_value",
       "name": "NUM1",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "97"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_ascii_to_int",
   "cat": "numbers_more",
   "colour": "#FF8C1A",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "ASCII单字符 %1 转换为整数",
     "args": [
      {
       "type": "input_value",
       "name": "OPERAND1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "a"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_str_to_int",
   "cat": "numbers_more",
   "colour": "#FF8C1A",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "字符串 %1 转十六进制字符串",
     "args": [
      {
       "type": "input_value",
       "name": "OPERAND1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "abcdef"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_hexstr_to_bin",
   "cat": "numbers_more",
   "colour": "#FF8C1A",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "十六进制字符串 %1 转二进制字节",
     "args": [
      {
       "type": "input_value",
       "name": "OPERAND1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "313233"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_str_to_base64",
   "cat": "numbers_more",
   "colour": "#FF8C1A",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "%1 以base64 格式编码 返回字节对象",
     "args": [
      {
       "type": "input_value",
       "name": "OPERAND1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "MindPlus"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_base64_to_byte",
   "cat": "numbers_more",
   "colour": "#FF8C1A",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "解码base64数据 %1 返回字节对象",
     "args": [
      {
       "type": "input_value",
       "name": "OPERAND1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "TWluZFBsdXM="
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_inputstring",
   "cat": "texts",
   "colour": "#921AFF",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "文本 %1",
     "args": [
      {
       "type": "input_value",
       "name": "STRING1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_text_numorletter",
   "cat": "texts",
   "colour": "#921AFF",
   "icon": false,
   "shape": "boolean",
   "lines": [
    {
     "text": "%1 %2 ？",
     "args": [
      {
       "type": "input_value",
       "name": "STRING1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "symbol": "\"\"",
        "quote": true
       }
      },
      {
       "type": "field_dropdown",
       "name": "TYPE",
       "options": [
        [
         "是数字",
         "is number"
        ],
        [
         "是字母",
         "is letter"
        ]
       ],
       "value": "is number"
      }
     ]
    }
   ]
  },
  {
   "type": "data_text_isnone",
   "cat": "texts",
   "colour": "#921AFF",
   "icon": false,
   "shape": "boolean",
   "lines": [
    {
     "text": "%1 是空的？",
     "args": [
      {
       "type": "input_value",
       "name": "STRING1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_text_length",
   "cat": "texts",
   "colour": "#921AFF",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "%1 的长度",
     "args": [
      {
       "type": "input_value",
       "name": "STRING1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_textsrobotone",
   "cat": "texts",
   "colour": "#921aff",
   "icon": true,
   "shape": "reporter",
   "lines": [
    {
     "text": "合并 %1 %2",
     "args": [
      {
       "type": "input_value",
       "name": "INPUT_0",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "apple"
        },
        "quote": true
       }
      },
      {
       "type": "input_value",
       "name": "INPUT_1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "banana"
        },
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_textsrobotfour",
   "cat": "texts",
   "colour": "#921AFF",
   "icon": false,
   "shape": "boolean",
   "lines": [
    {
     "text": "%1 包含 %2",
     "args": [
      {
       "type": "input_value",
       "name": "STRING1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "apple"
        },
        "symbol": "\"\"",
        "quote": true
       }
      },
      {
       "type": "input_value",
       "name": "STRING2",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "a"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_textsrobottwo",
   "cat": "texts",
   "colour": "#921AFF",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "获取 %1 的第 %2 个字符",
     "args": [
      {
       "type": "input_value",
       "name": "LETTER",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "apple"
        },
        "symbol": "\"\"",
        "quote": true
       }
      },
      {
       "type": "input_value",
       "name": "STRING",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_textsrobotseven",
   "cat": "texts",
   "colour": "#921AFF",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "%1 获取 %2 %3 个字符到 %4 %5 个字符",
     "args": [
      {
       "type": "input_value",
       "name": "STRING1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "MindPlus"
        },
        "symbol": "\"\"",
        "quote": true
       }
      },
      {
       "type": "field_dropdown",
       "name": "LIST",
       "options": [
        [
         "第",
         "first"
        ],
        [
         "倒数第",
         "last"
        ]
       ],
       "value": "first"
      },
      {
       "type": "input_value",
       "name": "STRING2",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "field_dropdown",
       "name": "LIST1",
       "options": [
        [
         "第",
         "first"
        ],
        [
         "倒数第",
         "last"
        ]
       ],
       "value": "first"
      },
      {
       "type": "input_value",
       "name": "STRING3",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "2"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_textsrobotsevenNew",
   "cat": "texts",
   "colour": "#921AFF",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "查找 %1 在 %2 中 %3 出现位置",
     "args": [
      {
       "type": "input_value",
       "name": "STRING1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "he"
        },
        "symbol": "\"\"",
        "quote": true
       }
      },
      {
       "type": "input_value",
       "name": "STRING2",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "hello"
        },
        "symbol": "\"\"",
        "quote": true
       }
      },
      {
       "type": "field_dropdown",
       "name": "LIST1",
       "options": [
        [
         "首次",
         "first"
        ],
        [
         "最后一次",
         "last"
        ]
       ],
       "value": "first"
      }
     ]
    }
   ]
  },
  {
   "type": "data_stringToNum",
   "cat": "texts",
   "colour": "#921AFF",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "将字符串 %1 转换为 %2",
     "args": [
      {
       "type": "input_value",
       "name": "STRING",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "123"
        },
        "symbol": "\"\"",
        "quote": true
       }
      },
      {
       "type": "field_dropdown",
       "name": "TYPE",
       "options": [
        [
         "整数",
         "Integer"
        ],
        [
         "小数",
         "Decimal"
        ]
       ],
       "value": "Integer"
      }
     ]
    }
   ]
  },
  {
   "type": "data_numToASCII",
   "cat": "texts",
   "colour": "#921AFF",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "将数字 %1 转换为 ASCII字符",
     "args": [
      {
       "type": "input_value",
       "name": "NUM",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_stringToASCII",
   "cat": "texts",
   "colour": "#921AFF",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "将字符 %1 转换为 ASCII数值",
     "args": [
      {
       "type": "input_value",
       "name": "STRING",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "a"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_numToString",
   "cat": "texts",
   "colour": "#921AFF",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "将数字 %1 转换为字符串",
     "args": [
      {
       "type": "input_value",
       "name": "NUM",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "132"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_formatstring2f",
   "cat": "texts_more",
   "colour": "#921aff",
   "icon": true,
   "shape": "reporter",
   "lines": [
    {
     "text": "格式化字符串 %1 % %2",
     "args": [
      {
       "type": "input_value",
       "name": "STRING1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "Value: %.2f"
        },
        "quote": true
       }
      },
      {
       "type": "input_value",
       "name": "INPUT_0",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_formatstring3",
   "cat": "texts_more",
   "colour": "#921AFF",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "格式化字符串 %1 format %2",
     "args": [
      {
       "type": "input_value",
       "name": "STRING1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "Value: {:.3}"
        },
        "symbol": "\"\"",
        "quote": true
       }
      },
      {
       "type": "input_value",
       "name": "OPERAND1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "data_text_escape",
   "cat": "texts_more",
   "colour": "#921AFF",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "文本转义字符 %1",
     "args": [
      {
       "type": "field_dropdown",
       "name": "TYPE",
       "options": [
        [
         "\\n",
         "\\n"
        ],
        [
         "\\n\\r",
         "\\n\\n"
        ],
        [
         "\\r",
         "\\r"
        ],
        [
         "\\r\\n",
         "\\r\\n"
        ],
        [
         "\\b",
         "\\b"
        ],
        [
         "\\t",
         "\\t"
        ],
        [
         "\\\\",
         "\\\\"
        ]
       ],
       "value": "\\n"
      }
     ]
    }
   ]
  },
  {
   "type": "data_stringmc",
   "cat": "variables",
   "colour": "#ED1B1B",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "变量 %1",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my variable"
      }
     ]
    }
   ]
  },
  {
   "type": "data_setStringtomc",
   "cat": "variables",
   "colour": "#ED1B1B",
   "icon": false,
   "shape": "stack",
   "lines": [
    {
     "text": "将变量 %1 赋值为 %2",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my variable"
      },
      {
       "type": "input_value",
       "name": "VALUE",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "list_init",
   "cat": "pylist",
   "colour": "#4cb5b1",
   "icon": true,
   "shape": "reporter",
   "lines": [
    {
     "text": "列表 %1 %2 %3",
     "args": [
      {
       "type": "input_value",
       "name": "INPUT_0",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "\"Mind+\""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "INPUT_1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "0"
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "INPUT_2",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "0"
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "list_clear",
   "cat": "pylist",
   "colour": "#4cb5b1",
   "icon": false,
   "shape": "stack",
   "lines": [
    {
     "text": "清空列表 %1",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_list"
      }
     ]
    }
   ]
  },
  {
   "type": "list_getLength",
   "cat": "pylist",
   "colour": "#4cb5b1",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "列表 %1 的长度",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_list"
      }
     ]
    }
   ]
  },
  {
   "type": "list_isEmpty",
   "cat": "pylist",
   "colour": "#4cb5b1",
   "icon": false,
   "shape": "boolean",
   "lines": [
    {
     "text": "列表 %1 是空的？",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_list"
      }
     ]
    }
   ]
  },
  {
   "type": "list_join",
   "cat": "pylist",
   "colour": "#4cb5b1",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "列表 %1 使用分隔符 %2 组合文本",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_list"
      },
      {
       "type": "input_value",
       "name": "SYMBOL",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ","
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "list_split",
   "cat": "pylist",
   "colour": "#4cb5b1",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "文本 %1 使用分隔符 %2 制作列表",
     "args": [
      {
       "type": "input_value",
       "name": "TEXT",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "symbol": "\"\"",
        "quote": true
       }
      },
      {
       "type": "input_value",
       "name": "SYMBOL",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ","
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "list_getValue",
   "cat": "pylist",
   "colour": "#4cb5b1",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "列表 %1 索引 %2 的值",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_list"
      },
      {
       "type": "input_value",
       "name": "INDEX",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "list_getValueRange",
   "cat": "pylist",
   "colour": "#4cb5b1",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "返回列表 %1 取 %2 %3 项到 %4 %5 项",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_list"
      },
      {
       "type": "field_dropdown",
       "name": "TYPE1",
       "options": [
        [
         "第",
         "#"
        ],
        [
         "倒数第",
         "countdown #"
        ]
       ],
       "value": "#"
      },
      {
       "type": "input_value",
       "name": "NUM1",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "field_dropdown",
       "name": "TYPE2",
       "options": [
        [
         "第",
         "#"
        ],
        [
         "倒数第",
         "countdown #"
        ]
       ],
       "value": "#"
      },
      {
       "type": "input_value",
       "name": "NUM2",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "1"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "list_insert",
   "cat": "pylist",
   "colour": "#4cb5b1",
   "icon": false,
   "shape": "stack",
   "lines": [
    {
     "text": "列表 %1 在索引 %2 处插入 %3",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_list"
      },
      {
       "type": "input_value",
       "name": "INDEX",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "VALUE",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "list_setValue",
   "cat": "pylist",
   "colour": "#4cb5b1",
   "icon": false,
   "shape": "stack",
   "lines": [
    {
     "text": "列表 %1 设置索引 %2 的值为 %3",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_list"
      },
      {
       "type": "input_value",
       "name": "INDEX",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "VALUE",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "list_delete",
   "cat": "pylist",
   "colour": "#4cb5b1",
   "icon": false,
   "shape": "stack",
   "lines": [
    {
     "text": "列表 %1 删除索引 %2 的值",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_list"
      },
      {
       "type": "input_value",
       "name": "INDEX",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "list_append",
   "cat": "pylist",
   "colour": "#4cb5b1",
   "icon": false,
   "shape": "stack",
   "lines": [
    {
     "text": "列表 %1 将 %2 添加到末尾",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_list"
      },
      {
       "type": "input_value",
       "name": "APPEND",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "0"
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "list_extend",
   "cat": "pylist",
   "colour": "#4cb5b1",
   "icon": false,
   "shape": "stack",
   "lines": [
    {
     "text": "列表 %1 追加列表 %2",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_list"
      },
      {
       "type": "field_variable",
       "name": "MCNUMBER2",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_list"
      }
     ]
    }
   ]
  },
  {
   "type": "list_tupleToList",
   "cat": "pylist",
   "colour": "#4cb5b1",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "元组 %1 转变为列表",
     "args": [
      {
       "type": "input_value",
       "name": "CONTENT",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "symbol": "()",
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "list_findIndex",
   "cat": "pylist",
   "colour": "#4cb5b1",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "列表 %1 查找 %2 的索引",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_list"
      },
      {
       "type": "input_value",
       "name": "VALUE",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "\"Mind+\""
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "list_sort",
   "cat": "pylist",
   "colour": "#4cb5b1",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "列表 %1 按 %2 排序为 %3",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_list"
      },
      {
       "type": "field_dropdown",
       "name": "TYPE",
       "options": [
        [
         "数字",
         "NUMERIC"
        ],
        [
         "字母",
         "TEXT"
        ],
        [
         "字母，忽略大小写",
         "IGNORE_CASE"
        ]
       ],
       "value": "NUMERIC"
      },
      {
       "type": "field_dropdown",
       "name": "MODE",
       "options": [
        [
         "升序",
         "False"
        ],
        [
         "降序",
         "True"
        ]
       ],
       "value": "False"
      }
     ]
    }
   ]
  },
  {
   "type": "list_has",
   "cat": "pylist",
   "colour": "#4cb5b1",
   "icon": false,
   "shape": "boolean",
   "lines": [
    {
     "text": "列表 %1 是否存在 %2",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_list"
      },
      {
       "type": "input_value",
       "name": "VALUE",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "tuple_init",
   "cat": "pytuple",
   "colour": "#ffaa2e",
   "icon": true,
   "shape": "reporter",
   "lines": [
    {
     "text": "元组 %1 %2 %3",
     "args": [
      {
       "type": "input_value",
       "name": "INPUT_0",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "0"
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "INPUT_1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "0"
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "INPUT_2",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "0"
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "tuple_minMaxLength",
   "cat": "pytuple",
   "colour": "#ffaa2e",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "元组 %1 %2",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_tuple"
      },
      {
       "type": "field_dropdown",
       "name": "TYPE",
       "options": [
        [
         "最小值",
         "min"
        ],
        [
         "最大值",
         "max"
        ],
        [
         "长度",
         "len"
        ]
       ],
       "value": "min"
      }
     ]
    }
   ]
  },
  {
   "type": "tuple_isInclude",
   "cat": "pytuple",
   "colour": "#ffaa2e",
   "icon": false,
   "shape": "boolean",
   "lines": [
    {
     "text": "元组 %1 包含 %2 ？",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_tuple"
      },
      {
       "type": "input_value",
       "name": "STRING",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "0"
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "tuple_getValue",
   "cat": "pytuple",
   "colour": "#ffaa2e",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "元组 %1 索引 %2 的值",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_tuple"
      },
      {
       "type": "input_value",
       "name": "INDEX",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "tuple_getValueRange",
   "cat": "pytuple",
   "colour": "#ffaa2e",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "返回元组 %1 取 %2 %3 项到 %4 %5 项",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_tuple"
      },
      {
       "type": "field_dropdown",
       "name": "TYPE1",
       "options": [
        [
         "第",
         "#"
        ],
        [
         "倒数第",
         "countdown #"
        ]
       ],
       "value": "#"
      },
      {
       "type": "input_value",
       "name": "NUM1",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "field_dropdown",
       "name": "TYPE2",
       "options": [
        [
         "第",
         "#"
        ],
        [
         "倒数第",
         "countdown #"
        ]
       ],
       "value": "#"
      },
      {
       "type": "input_value",
       "name": "NUM2",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "1"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "tuple_listToTulpe",
   "cat": "pytuple",
   "colour": "#ffaa2e",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "列表 %1 转元组",
     "args": [
      {
       "type": "input_value",
       "name": "LIST",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "symbol": "[]",
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "dictionary_init",
   "cat": "pydict",
   "colour": "#c952e1",
   "icon": true,
   "shape": "reporter",
   "lines": [
    {
     "text": "字典 { %1 : %2 }",
     "args": [
      {
       "type": "input_value",
       "name": "DICTIONARY_KEY_0",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "\"number1\""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "DICTIONARY_VALUE_0",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "0"
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "dictionary_getValue",
   "cat": "pydict",
   "colour": "#c952e1",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "字典 %1 键 %2 的值",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_dict"
      },
      {
       "type": "input_value",
       "name": "KEY",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "Age"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "dictionary_setValue",
   "cat": "pydict",
   "colour": "#c952e1",
   "icon": false,
   "shape": "stack",
   "lines": [
    {
     "text": "字典 %1 键 %2 的值设置为 %3",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_dict"
      },
      {
       "type": "input_value",
       "name": "KEY",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "Age"
        },
        "symbol": "\"\"",
        "quote": true
       }
      },
      {
       "type": "input_value",
       "name": "VALUE",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "8"
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "dictionary_deleteKey",
   "cat": "pydict",
   "colour": "#c952e1",
   "icon": false,
   "shape": "stack",
   "lines": [
    {
     "text": "字典 %1 删除键 %2",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_dict"
      },
      {
       "type": "input_value",
       "name": "KEY",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "Age"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "dictionary_clear",
   "cat": "pydict",
   "colour": "#c952e1",
   "icon": false,
   "shape": "stack",
   "lines": [
    {
     "text": "清空字典 %1",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_dict"
      }
     ]
    }
   ]
  },
  {
   "type": "dictionary_isInclude",
   "cat": "pydict",
   "colour": "#c952e1",
   "icon": false,
   "shape": "boolean",
   "lines": [
    {
     "text": "字典 %1 包含键 %2 ？",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_dict"
      },
      {
       "type": "input_value",
       "name": "KEY",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "Age"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "dictionary_getLength",
   "cat": "pydict",
   "colour": "#c952e1",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "字典 %1 长度",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_dict"
      }
     ]
    }
   ]
  },
  {
   "type": "dictionary_list",
   "cat": "pydict",
   "colour": "#c952e1",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "字典 %1 %2 的列表",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_dict"
      },
      {
       "type": "field_dropdown",
       "name": "TYPE",
       "options": [
        [
         "键",
         "keys"
        ],
        [
         "值",
         "values"
        ]
       ],
       "value": "keys"
      }
     ]
    }
   ]
  },
  {
   "type": "set_init",
   "cat": "pyset",
   "colour": "#48bef9",
   "icon": true,
   "shape": "reporter",
   "lines": [
    {
     "text": "集合 %1",
     "args": [
      {
       "type": "input_value",
       "name": "INPUT_0",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "\"mind+\""
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "set_initEmpty",
   "cat": "pyset",
   "colour": "#48bef9",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "初始化空集合",
     "args": []
    }
   ]
  },
  {
   "type": "set_update",
   "cat": "pyset",
   "colour": "#48bef9",
   "icon": false,
   "shape": "stack",
   "lines": [
    {
     "text": "集合 %1 更新为与集合 %2 的 %3",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_set"
      },
      {
       "type": "field_variable",
       "name": "MCNUMBER2",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_set"
      },
      {
       "type": "field_dropdown",
       "name": "TYPE",
       "options": [
        [
         "交集",
         "|"
        ],
        [
         "并集",
         "&"
        ],
        [
         "差集",
         "-"
        ]
       ],
       "value": "|"
      }
     ]
    }
   ]
  },
  {
   "type": "set_remove",
   "cat": "pyset",
   "colour": "#48bef9",
   "icon": false,
   "shape": "stack",
   "lines": [
    {
     "text": "集合 %1 移除 %2",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_set"
      },
      {
       "type": "input_value",
       "name": "VALUE",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "set_clear",
   "cat": "pyset",
   "colour": "#48bef9",
   "icon": false,
   "shape": "stack",
   "lines": [
    {
     "text": "清空集合 %1",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_set"
      }
     ]
    }
   ]
  },
  {
   "type": "set_copy",
   "cat": "pyset",
   "colour": "#48bef9",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "复制集合 %1",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_set"
      }
     ]
    }
   ]
  },
  {
   "type": "set_has",
   "cat": "pyset",
   "colour": "#48bef9",
   "icon": false,
   "shape": "boolean",
   "lines": [
    {
     "text": "集合 %1 是否存在 %2",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_set"
      },
      {
       "type": "input_value",
       "name": "VALUE",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "set_updateValue",
   "cat": "pyset",
   "colour": "#48bef9",
   "icon": false,
   "shape": "stack",
   "lines": [
    {
     "text": "集合 %1 添加可迭代对象 %2",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_set"
      },
      {
       "type": "input_value",
       "name": "VALUE",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "set_addValue",
   "cat": "pyset",
   "colour": "#48bef9",
   "icon": false,
   "shape": "stack",
   "lines": [
    {
     "text": "集合 %1 添加单个元素 %2",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_set"
      },
      {
       "type": "input_value",
       "name": "VALUE",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "set_isSubsetSuperset",
   "cat": "pyset",
   "colour": "#48bef9",
   "icon": false,
   "shape": "boolean",
   "lines": [
    {
     "text": "集合 %1 为集合 %2 的 %3 ？",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_set"
      },
      {
       "type": "field_variable",
       "name": "MCNUMBER2",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_set"
      },
      {
       "type": "field_dropdown",
       "name": "TYPE",
       "options": [
        [
         "子集",
         "issubset"
        ],
        [
         "超集",
         "issuperset"
        ]
       ],
       "value": "issubset"
      }
     ]
    }
   ]
  },
  {
   "type": "set_intersectionUnionSetDifference",
   "cat": "pyset",
   "colour": "#48bef9",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "取 %1 集合 %2 集合 %3",
     "args": [
      {
       "type": "field_dropdown",
       "name": "TYPE",
       "options": [
        [
         "交集",
         "&"
        ],
        [
         "并集",
         "|"
        ],
        [
         "差集",
         "-"
        ]
       ],
       "value": "&"
      },
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_set"
      },
      {
       "type": "field_variable",
       "name": "MCNUMBER2",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_set"
      }
     ]
    }
   ]
  },
  {
   "type": "set_length",
   "cat": "pyset",
   "colour": "#48bef9",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "集合 %1 长度",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_set"
      }
     ]
    }
   ]
  },
  {
   "type": "set_pop",
   "cat": "pyset",
   "colour": "#48bef9",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "返回随机项 并从集合 %1 移除",
     "args": [
      {
       "type": "field_variable",
       "name": "MCNUMBER",
       "variableTypes": [
        "mcnumber"
       ],
       "value": "my_set"
      }
     ]
    }
   ]
  },
  {
   "type": "start",
   "cat": "pythonBase",
   "colour": "#2e5474",
   "icon": false,
   "shape": "hat",
   "lines": [
    {
     "text": "Python主程序开始",
     "args": []
    }
   ]
  },
  {
   "type": "pythonBase_input",
   "cat": "pythonBase",
   "colour": "#2e5474",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "获取输入，提示语为 %1",
     "args": [
      {
       "type": "input_value",
       "name": "TEXT",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "please input:"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "pythonBase_print",
   "cat": "pythonBase",
   "colour": "#2e5474",
   "icon": false,
   "shape": "stack",
   "lines": [
    {
     "text": "打印 %1",
     "args": [
      {
       "type": "input_value",
       "name": "TEXT",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "Hello World"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "pythonBase_print_with_end",
   "cat": "pythonBase",
   "colour": "#2e5474",
   "icon": false,
   "shape": "stack",
   "lines": [
    {
     "text": "打印 %1 后缀 %2",
     "args": [
      {
       "type": "input_value",
       "name": "TEXT",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "Hello World"
        },
        "symbol": "\"\"",
        "quote": true
       }
      },
      {
       "type": "input_value",
       "name": "END",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "pythonBase_file_open",
   "cat": "pythonBase",
   "colour": "#2e5474",
   "icon": false,
   "shape": "stack",
   "lines": [
    {
     "text": "以 %1 格式 %2 模式打开文件 %3 并返回 %4",
     "args": [
      {
       "type": "input_value",
       "name": "Format",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "UTF8"
        },
        "symbol": "\"\"",
        "quote": true
       }
      },
      {
       "type": "field_dropdown",
       "name": "TYPE",
       "options": [
        [
         "读取",
         "read"
        ],
        [
         "写入",
         "write"
        ],
        [
         "追加",
         "add"
        ]
       ],
       "value": "read"
      },
      {
       "type": "input_value",
       "name": "FileName",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "Mind+.txt"
        },
        "symbol": "\"\"",
        "quote": true
       }
      },
      {
       "type": "input_value",
       "name": "FileObj",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "fileObj"
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "pythonBase_file_open_b",
   "cat": "pythonBase",
   "colour": "#2e5474",
   "icon": false,
   "shape": "stack",
   "lines": [
    {
     "text": "以 %1 模式打开文件 %2 并返回 %3",
     "args": [
      {
       "type": "field_dropdown",
       "name": "TYPE",
       "options": [
        [
         "二进制读取",
         "readBit"
        ],
        [
         "二进制写入",
         "writeBit"
        ],
        [
         "二进制追加",
         "addBit"
        ]
       ],
       "value": "readBit"
      },
      {
       "type": "input_value",
       "name": "FileName",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "Mind+.txt"
        },
        "symbol": "\"\"",
        "quote": true
       }
      },
      {
       "type": "input_value",
       "name": "FileObj",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "fileObj"
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "pythonBase_file_close",
   "cat": "pythonBase",
   "colour": "#2e5474",
   "icon": false,
   "shape": "stack",
   "lines": [
    {
     "text": "%1 关闭",
     "args": [
      {
       "type": "input_value",
       "name": "FileName",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "fileObj"
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "pythonBase_file_read",
   "cat": "pythonBase",
   "colour": "#2e5474",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "%1 读取 %2",
     "args": [
      {
       "type": "input_value",
       "name": "FileName",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "fileObj"
        },
        "quote": false
       }
      },
      {
       "type": "field_dropdown",
       "name": "TYPE",
       "options": [
        [
         "整个文件",
         "all"
        ],
        [
         "一行内容",
         "line"
        ],
        [
         "整个文件所有行",
         "lines"
        ]
       ],
       "value": "all"
      }
     ]
    }
   ]
  },
  {
   "type": "pythonBase_file_write",
   "cat": "pythonBase",
   "colour": "#2e5474",
   "icon": false,
   "shape": "stack",
   "lines": [
    {
     "text": "%1 写入 %2",
     "args": [
      {
       "type": "input_value",
       "name": "FileName",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "fileObj"
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "Value",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "text"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "pythonBase_get_time",
   "cat": "pythonBase",
   "colour": "#2e5474",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "获取系统时间 %1",
     "args": [
      {
       "type": "field_dropdown",
       "name": "TYPE",
       "options": [
        [
         "年",
         "year"
        ],
        [
         "月",
         "month"
        ],
        [
         "日",
         "day"
        ],
        [
         "时",
         "hour"
        ],
        [
         "分",
         "minute"
        ],
        [
         "秒",
         "second"
        ],
        [
         "本周的第几天",
         "day of week"
        ],
        [
         "今年的第几天",
         "day of year"
        ]
       ],
       "value": "year"
      }
     ]
    }
   ]
  },
  {
   "type": "pythonBase_get_time_format",
   "cat": "pythonBase",
   "colour": "#2e5474",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "获取系统时间 %1",
     "args": [
      {
       "type": "field_dropdown",
       "name": "TYPE",
       "options": [
        [
         "时:分:秒",
         "hour:minute:second"
        ],
        [
         "时:分",
         "hour:minute"
        ],
        [
         "年/月/日",
         "year/month/day"
        ],
        [
         "年/月",
         "year/month"
        ],
        [
         "年-月-日",
         "year-month-day"
        ],
        [
         "年/月/日 时:分:秒",
         "year/month/day hour:minute:second"
        ]
       ],
       "value": "hour:minute:second"
      }
     ]
    }
   ]
  },
  {
   "type": "pythonBase_get_timestamp",
   "cat": "pythonBase",
   "colour": "#2e5474",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "获取系统时间戳",
     "args": []
    }
   ]
  },
  {
   "type": "pythonBase_get_time_format_custom",
   "cat": "pythonBase",
   "colour": "#2e5474",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "获取系统时间 格式化 ( %1 )",
     "args": [
      {
       "type": "input_value",
       "name": "formatStr",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "%Y/%m/%d %H:%M:%S"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_isButtonABPressed",
   "cat": "unihiker",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "boolean",
   "lines": [
    {
     "text": "按钮 %1 被按下？",
     "args": [
      {
       "type": "field_dropdown",
       "name": "BUTTONAB",
       "options": [
        [
         "A",
         "a"
        ],
        [
         "B",
         "b"
        ]
       ],
       "value": "a"
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_readAmbientLight",
   "cat": "unihiker",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "reporter",
   "lines": [
    {
     "text": "读取环境光强度",
     "args": []
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_readMicrophoneSound",
   "cat": "unihiker",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "reporter",
   "lines": [
    {
     "text": "读取麦克风声音强度",
     "args": []
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_readXYZSAcceleratedSpeed",
   "cat": "unihiker",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "reporter",
   "lines": [
    {
     "text": "读取加速度的值 %1",
     "args": [
      {
       "type": "field_dropdown",
       "name": "XYZS",
       "options": [
        [
         "x",
         "x"
        ],
        [
         "y",
         "y"
        ],
        [
         "z",
         "z"
        ],
        [
         "强度",
         "strength"
        ]
       ],
       "value": "x"
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_readGyroscopeXYZ",
   "cat": "unihiker",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "reporter",
   "lines": [
    {
     "text": "读取陀螺仪的值 %1",
     "args": [
      {
       "type": "field_dropdown",
       "name": "XYZ",
       "options": [
        [
         "x",
         "x"
        ],
        [
         "y",
         "y"
        ],
        [
         "z",
         "z"
        ]
       ],
       "value": "x"
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_unihikerPin",
   "cat": "unihiker",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "reporter",
   "lines": [
    {
     "text": "行空板引脚 %1",
     "args": [
      {
       "type": "input_value",
       "name": "PIN",
       "shadow": {
        "type": "ext-DFRobot-unihiker@0.0.3_menu_getUnihikerPinMenu",
        "fields": {
         "getUnihikerPinMenu": "P21"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_digitalRead",
   "cat": "unihiker",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "boolean",
   "lines": [
    {
     "text": "读取数字引脚 %1",
     "args": [
      {
       "type": "input_value",
       "name": "PIN",
       "shadow": {
        "type": "ext-DFRobot-unihiker@0.0.3_menu_getUnihikerDigitalPinRead_Menu",
        "fields": {
         "getUnihikerDigitalPinRead_Menu": "P21"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_analogRead",
   "cat": "unihiker",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "reporter",
   "lines": [
    {
     "text": "读取模拟引脚(ADC 0-4095) %1",
     "args": [
      {
       "type": "input_value",
       "name": "PIN",
       "shadow": {
        "type": "ext-DFRobot-unihiker@0.0.3_menu_getUnihikerReadPinAdc_Menu",
        "fields": {
         "getUnihikerReadPinAdc_Menu": "P21"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_digitalWrite",
   "cat": "unihiker",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "设置数字引脚 %1 输出 %2",
     "args": [
      {
       "type": "input_value",
       "name": "PIN",
       "shadow": {
        "type": "ext-DFRobot-unihiker@0.0.3_menu_getUnihikerDigitalPinWrite_Menu",
        "fields": {
         "getUnihikerDigitalPinWrite_Menu": "P25"
        }
       }
      },
      {
       "type": "field_dropdown",
       "name": "VALUE",
       "options": [
        [
         "低电平",
         "0"
        ],
        [
         "高电平",
         "1"
        ]
       ],
       "value": "0"
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_analogWrite",
   "cat": "unihiker",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "设置模拟引脚 %1 输出(PWM) %2",
     "args": [
      {
       "type": "input_value",
       "name": "PIN",
       "shadow": {
        "type": "ext-DFRobot-unihiker@0.0.3_menu_getUnihikerAnalogPinWrite_Menu",
        "fields": {
         "getUnihikerAnalogPinWrite_Menu": "P21"
        }
       }
      },
      {
       "type": "input_value",
       "name": "VALUE",
       "shadow": {
        "type": "math_slider",
        "fields": {
         "NUM": "512"
        },
        "min": 0,
        "max": 1023
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_showText",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "对象名 %1 显示文字 %2 在X %3 Y %4 字号 %5 颜色 %6",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "TEXT",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "行空板M10"
        },
        "symbol": "\"\"",
        "quote": true
       }
      },
      {
       "type": "input_value",
       "name": "X",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "Y",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "FONTSIZE",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "20"
        }
       }
      },
      {
       "type": "input_value",
       "name": "COLOR",
       "shadow": {
        "type": "colour_palette",
        "fields": {
         "COLOUR": "#0000ff"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_showTextWithDigitalTubeStyle",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "对象名 %1 显示仿数码管字体 %2 在:X %3 Y %4 字号 %5 颜色 %6",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "TEXT",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "1234"
        },
        "symbol": "\"\"",
        "quote": true
       }
      },
      {
       "type": "input_value",
       "name": "X",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "Y",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "FONTSIZE",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "20"
        }
       }
      },
      {
       "type": "input_value",
       "name": "COLOR",
       "shadow": {
        "type": "colour_palette",
        "fields": {
         "COLOUR": "#0000ff"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_showImage",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "对象名 %1 显示图片 %2 在X %3 Y %4",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "IMG",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "img.png"
        },
        "symbol": "\"\"",
        "quote": true
       }
      },
      {
       "type": "input_value",
       "name": "X",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "Y",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_showInsetLiveExpression",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "对象名 %1 显示内置动态表情 %2 在X %3 Y %4 间隔 %5 秒",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "EXPRESSION",
       "shadow": {
        "type": "ext-DFRobot-unihiker@0.0.3_menu_getExpressionMenu",
        "fields": {
         "getExpressionMenu": "\"Smile\""
        }
       }
      },
      {
       "type": "input_value",
       "name": "X",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "Y",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "DURATION",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0.2"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_addButtonClickFun",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "对象名 %1 增加按钮 %2 在X %3 Y %4 宽 %5 高 %6 点击回调函数 %7",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "BUTTON",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "按钮"
        },
        "symbol": "\"\"",
        "quote": true
       }
      },
      {
       "type": "input_value",
       "name": "X",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "Y",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "WIDTH",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "40"
        }
       }
      },
      {
       "type": "input_value",
       "name": "HEIGHT",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "30"
        }
       }
      },
      {
       "type": "input_value",
       "name": "FUN",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "button_click1"
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_showClock",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "对象名 %1 显示时钟在X %2 Y %3 半径 %4 颜色 %5",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "X",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "120"
        }
       }
      },
      {
       "type": "input_value",
       "name": "Y",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "100"
        }
       }
      },
      {
       "type": "input_value",
       "name": "RADIUS",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "50"
        }
       }
      },
      {
       "type": "input_value",
       "name": "COLOR",
       "shadow": {
        "type": "colour_palette",
        "fields": {
         "COLOUR": "#0000ff"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_showClockWithFillStyle",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "对象名 %1 显示填充时钟在X %2 Y %3 半径 %4 边框颜色 %5 填充颜色 %6",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "X",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "120"
        }
       }
      },
      {
       "type": "input_value",
       "name": "Y",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "100"
        }
       }
      },
      {
       "type": "input_value",
       "name": "RADIUS",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "50"
        }
       }
      },
      {
       "type": "input_value",
       "name": "COLOR1",
       "shadow": {
        "type": "colour_palette",
        "fields": {
         "COLOUR": "#0000ff"
        }
       }
      },
      {
       "type": "input_value",
       "name": "COLOR2",
       "shadow": {
        "type": "colour_palette",
        "fields": {
         "COLOUR": "#0000ff"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_showQrCode",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "对象名 %1 显示二维码 内容 %2 在X %3 Y %4 边长 %5",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "VALUE",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "https://unihiker.com"
        },
        "symbol": "\"\"",
        "quote": true
       }
      },
      {
       "type": "input_value",
       "name": "X",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "70"
        }
       }
      },
      {
       "type": "input_value",
       "name": "Y",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "100"
        }
       }
      },
      {
       "type": "input_value",
       "name": "WIDTH",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "100"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_drawLine",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "对象名 %1 显示线段 起点X %2 Y %3 终点X %4 Y %5 线宽 %6 颜色 %7",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "X1",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "Y1",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "X2",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "240"
        }
       }
      },
      {
       "type": "input_value",
       "name": "Y2",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "320"
        }
       }
      },
      {
       "type": "input_value",
       "name": "LINEWIDTH",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "1"
        }
       }
      },
      {
       "type": "input_value",
       "name": "COLOR",
       "shadow": {
        "type": "colour_palette",
        "fields": {
         "COLOUR": "#0000ff"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_drawRectangle",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "对象名 %1 显示矩形 在X %2 Y %3 宽 %4 高 %5 线宽 %6 边框颜色 %7",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "X",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "Y",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "WIDTH",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "100"
        }
       }
      },
      {
       "type": "input_value",
       "name": "HEIGHT",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "200"
        }
       }
      },
      {
       "type": "input_value",
       "name": "LINEWIDTH",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "1"
        }
       }
      },
      {
       "type": "input_value",
       "name": "COLOR",
       "shadow": {
        "type": "colour_palette",
        "fields": {
         "COLOUR": "#0000ff"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_drawRectangleWithFillStyle",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "对象名 %1 显示填充矩形 在X %2 Y %3 宽 %4 高 %5 填充颜色 %6",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "X",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "Y",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "WIDTH",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "100"
        }
       }
      },
      {
       "type": "input_value",
       "name": "HEIGHT",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "200"
        }
       }
      },
      {
       "type": "input_value",
       "name": "COLOR",
       "shadow": {
        "type": "colour_palette",
        "fields": {
         "COLOUR": "#0000ff"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_drawRoundRectangle",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "对象名 %1 显示圆角矩形 在X %2 Y %3 宽 %4 高 %5 圆角半径 %6 线宽 %7 边框颜色 %8",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "X",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "Y",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "WIDTH",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "100"
        }
       }
      },
      {
       "type": "input_value",
       "name": "HEIGHT",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "200"
        }
       }
      },
      {
       "type": "input_value",
       "name": "RADIUS",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "5"
        }
       }
      },
      {
       "type": "input_value",
       "name": "LINEWIDTH",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "1"
        }
       }
      },
      {
       "type": "input_value",
       "name": "COLOR",
       "shadow": {
        "type": "colour_palette",
        "fields": {
         "COLOUR": "#0000ff"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_drawRoundRectangleWithFillStyle",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "对象名 %1 显示圆角填充矩形 在X %2 Y %3 宽 %4 高 %5 圆角半径 %6 填充颜色 %7",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "X",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "Y",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "WIDTH",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "100"
        }
       }
      },
      {
       "type": "input_value",
       "name": "HEIGHT",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "200"
        }
       }
      },
      {
       "type": "input_value",
       "name": "RADIUS",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "5"
        }
       }
      },
      {
       "type": "input_value",
       "name": "COLOR",
       "shadow": {
        "type": "colour_palette",
        "fields": {
         "COLOUR": "#0000ff"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_drawCircle",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "对象名 %1 显示圆形在X %2 Y %3 半径 %4 线宽 %5 边框颜色 %6",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "X",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "120"
        }
       }
      },
      {
       "type": "input_value",
       "name": "Y",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "100"
        }
       }
      },
      {
       "type": "input_value",
       "name": "RADIUS",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "50"
        }
       }
      },
      {
       "type": "input_value",
       "name": "LINEWIDTH",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "1"
        }
       }
      },
      {
       "type": "input_value",
       "name": "COLOR",
       "shadow": {
        "type": "colour_palette",
        "fields": {
         "COLOUR": "#0000ff"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_drawCircleWithFillStyle",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "对象名 %1 显示填充圆形在X %2 Y %3 半径 %4 填充颜色 %5",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "X",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "120"
        }
       }
      },
      {
       "type": "input_value",
       "name": "Y",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "100"
        }
       }
      },
      {
       "type": "input_value",
       "name": "RADIUS",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "50"
        }
       }
      },
      {
       "type": "input_value",
       "name": "COLOR",
       "shadow": {
        "type": "colour_palette",
        "fields": {
         "COLOUR": "#0000ff"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_updateObjectNumberParams",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "更新对象名 %1 的数字参数 %2 为 %3",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "field_dropdown",
       "name": "PARAMS",
       "options": [
        [
         "x",
         "x"
        ],
        [
         "y",
         "y"
        ],
        [
         "宽",
         "w"
        ],
        [
         "高",
         "h"
        ],
        [
         "半径",
         "r"
        ],
        [
         "线宽",
         "width"
        ],
        [
         "起始点x",
         "x0"
        ],
        [
         "起始点y",
         "y0"
        ],
        [
         "终止点x",
         "x1"
        ],
        [
         "终止点y",
         "y1"
        ],
        [
         "字体大小",
         "font_size"
        ]
       ],
       "value": "x"
      },
      {
       "type": "input_value",
       "name": "VALUE",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "1"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_updateObjectNumbersParams",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "更新对象名 %1 的数字参数 %2 为 %3 %4 为 %5",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "field_dropdown",
       "name": "PARAMS1",
       "options": [
        [
         "x",
         "x"
        ],
        [
         "y",
         "y"
        ],
        [
         "宽",
         "w"
        ],
        [
         "高",
         "h"
        ],
        [
         "半径",
         "r"
        ],
        [
         "线宽",
         "width"
        ],
        [
         "起始点x",
         "x0"
        ],
        [
         "起始点y",
         "y0"
        ],
        [
         "终止点x",
         "x1"
        ],
        [
         "终止点y",
         "y1"
        ],
        [
         "字体大小",
         "font_size"
        ]
       ],
       "value": "x"
      },
      {
       "type": "input_value",
       "name": "VALUE1",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "1"
        }
       }
      },
      {
       "type": "field_dropdown",
       "name": "PARAMS2",
       "options": [
        [
         "x",
         "x"
        ],
        [
         "y",
         "y"
        ],
        [
         "宽",
         "w"
        ],
        [
         "高",
         "h"
        ],
        [
         "半径",
         "r"
        ],
        [
         "线宽",
         "width"
        ],
        [
         "起始点x",
         "x0"
        ],
        [
         "起始点y",
         "y0"
        ],
        [
         "终止点x",
         "x1"
        ],
        [
         "终止点y",
         "y1"
        ],
        [
         "字体大小",
         "font_size"
        ]
       ],
       "value": "y"
      },
      {
       "type": "input_value",
       "name": "VALUE2",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "1"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_updateObjectStringParams",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "更新对象名 %1 的文本内容参数为 %2",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "VALUE",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "你好"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_updateObjectColorPalette",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "更新对象名 %1 的颜色为 %2",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "COLOR",
       "shadow": {
        "type": "colour_palette",
        "fields": {
         "COLOUR": "#0000ff"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_updateObjectColorRGB",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "更新对象名 %1 的颜色为 红 %2 绿 %3 蓝 %4",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "RED",
       "shadow": {
        "type": "math_slider",
        "fields": {
         "NUM": "255"
        },
        "min": 0,
        "max": 255
       }
      },
      {
       "type": "input_value",
       "name": "GREEN",
       "shadow": {
        "type": "math_slider",
        "fields": {
         "NUM": "255"
        },
        "min": 0,
        "max": 255
       }
      },
      {
       "type": "input_value",
       "name": "BLUE",
       "shadow": {
        "type": "math_slider",
        "fields": {
         "NUM": "255"
        },
        "min": 0,
        "max": 255
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_updateObjectColorName",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "更新对象名 %1 的颜色为 %2",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "COLOR",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "blue"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_updateObjectStandardPoint",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "更新对象名 %1 的基准点为 %2",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "field_dropdown",
       "name": "POSITION",
       "options": [
        [
         "中心",
         "center"
        ],
        [
         "上",
         "top"
        ],
        [
         "下",
         "bottom"
        ],
        [
         "左",
         "left"
        ],
        [
         "右",
         "right"
        ],
        [
         "左上角",
         "top_left"
        ],
        [
         "右上角",
         "top_right"
        ],
        [
         "左下角",
         "bottom_left"
        ],
        [
         "右下角",
         "bottom_right"
        ]
       ],
       "value": "center"
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_updateTimeObjectValue",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "更新时钟对象 %1 的时间为 %2 时 %3 分 %4 秒",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "HOUR",
       "shadow": {
        "type": "math_slider",
        "fields": {
         "NUM": "10"
        },
        "min": 0,
        "max": 11
       }
      },
      {
       "type": "input_value",
       "name": "MINUTE",
       "shadow": {
        "type": "math_slider",
        "fields": {
         "NUM": "0"
        },
        "min": 0,
        "max": 59
       }
      },
      {
       "type": "input_value",
       "name": "SECOND",
       "shadow": {
        "type": "math_slider",
        "fields": {
         "NUM": "0"
        },
        "min": 0,
        "max": 59
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_setObjClickFun",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "对象名 %1 的点击回调函数为 %2",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "FUNCTIONNAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "button_click1"
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_whenClickTriggerFun",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "hat",
   "lines": [
    {
     "text": "当点击回调函数 %1 被触发",
     "args": [
      {
       "type": "input_value",
       "name": "FUNCTIONNAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "button_click1"
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_updateImgObjSrc",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "更新图片对象 %1 图片源为 %2",
     "args": [
      {
       "type": "input_value",
       "name": "IMG",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "SRC",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "img2.png"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_updateExpressionObjSrc",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "更新表情对象 %1 表情源为 %2",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "EXPRESSION",
       "shadow": {
        "type": "ext-DFRobot-unihiker@0.0.3_menu_getExpressionMenu",
        "fields": {
         "getExpressionMenu": "\"Sleep\""
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_updateButtonStatus",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "更新按钮对象 %1 为 %2",
     "args": [
      {
       "type": "input_value",
       "name": "BUTTON",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "field_dropdown",
       "name": "STATUS",
       "options": [
        [
         "启用",
         "normal"
        ],
        [
         "禁用",
         "disable"
        ]
       ],
       "value": "normal"
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_updateObjectParamWithInput",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "更新对象 %1 的参数 %2 为 %3",
     "args": [
      {
       "type": "input_value",
       "name": "OBJECT",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "KEY",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "VALUE",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_updateObjectParamsWithInput",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "更新对象 %1 的参数1 %2 为 %3 参数2 %4 为 %5",
     "args": [
      {
       "type": "input_value",
       "name": "OBJECT",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "KEY1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "VALUE1",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "KEY2",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "VALUE2",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_removeObject",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "删除对象 %1",
     "args": [
      {
       "type": "input_value",
       "name": "OBJECT",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": ""
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_removeAllObject",
   "cat": "unihiker_screen",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "删除所有对象",
     "args": []
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_whenMouseMove_X_eventHeadInner_",
   "cat": "unihiker_event",
   "colour": "#00C4DD",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "X",
     "args": []
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_whenMouseMove_Y_eventHeadInner_",
   "cat": "unihiker_event",
   "colour": "#00C4DD",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "Y",
     "args": []
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_whenMouseMove",
   "cat": "unihiker_event",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "hat",
   "lines": [
    {
     "text": "当接收到鼠标移动事件 返回坐标 %1 %2",
     "args": [
      {
       "type": "input_value",
       "name": "X",
       "shadow": {
        "type": "ext-DFRobot-unihiker@0.0.3_whenMouseMove_X_eventHeadInner_",
        "fields": {},
        "label": "X"
       }
      },
      {
       "type": "input_value",
       "name": "Y",
       "shadow": {
        "type": "ext-DFRobot-unihiker@0.0.3_whenMouseMove_Y_eventHeadInner_",
        "fields": {},
        "label": "Y"
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_whenButtonABPress",
   "cat": "unihiker_event",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "hat",
   "lines": [
    {
     "text": "当行空板按键 %1 被按下",
     "args": [
      {
       "type": "field_dropdown",
       "name": "BUTTONAB",
       "options": [
        [
         "A",
         "a"
        ],
        [
         "B",
         "b"
        ]
       ],
       "value": "a"
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_whenKeyboardPress",
   "cat": "unihiker_event",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "hat",
   "lines": [
    {
     "text": "当键盘按键 %1 被按下",
     "args": [
      {
       "type": "input_value",
       "name": "KEYBOARD",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "a"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_numberKeyboard",
   "cat": "unihiker_event",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "reporter",
   "lines": [
    {
     "text": "数字及字母键 %1",
     "args": [
      {
       "type": "field_dropdown",
       "name": "KEYBOARD",
       "options": [
        [
         "0",
         "0"
        ],
        [
         "1",
         "1"
        ],
        [
         "2",
         "2"
        ],
        [
         "3",
         "3"
        ],
        [
         "4",
         "4"
        ],
        [
         "5",
         "5"
        ],
        [
         "6",
         "6"
        ],
        [
         "7",
         "7"
        ],
        [
         "8",
         "8"
        ],
        [
         "9",
         "9"
        ],
        [
         "a",
         "a"
        ],
        [
         "b",
         "b"
        ],
        [
         "c",
         "c"
        ],
        [
         "d",
         "d"
        ],
        [
         "e",
         "e"
        ],
        [
         "f",
         "f"
        ],
        [
         "g",
         "g"
        ],
        [
         "h",
         "h"
        ],
        [
         "i",
         "i"
        ],
        [
         "j",
         "j"
        ],
        [
         "k",
         "k"
        ],
        [
         "l",
         "l"
        ],
        [
         "m",
         "m"
        ],
        [
         "n",
         "n"
        ],
        [
         "o",
         "o"
        ],
        [
         "p",
         "p"
        ],
        [
         "q",
         "q"
        ],
        [
         "r",
         "r"
        ],
        [
         "s",
         "s"
        ],
        [
         "t",
         "t"
        ],
        [
         "u",
         "u"
        ],
        [
         "v",
         "v"
        ],
        [
         "w",
         "w"
        ],
        [
         "x",
         "x"
        ],
        [
         "y",
         "y"
        ],
        [
         "z",
         "z"
        ],
        [
         "A",
         "A"
        ],
        [
         "B",
         "B"
        ],
        [
         "C",
         "C"
        ],
        [
         "D",
         "D"
        ],
        [
         "E",
         "E"
        ],
        [
         "F",
         "F"
        ],
        [
         "G",
         "G"
        ],
        [
         "H",
         "H"
        ],
        [
         "I",
         "I"
        ],
        [
         "J",
         "J"
        ],
        [
         "K",
         "K"
        ],
        [
         "L",
         "L"
        ],
        [
         "M",
         "M"
        ],
        [
         "N",
         "N"
        ],
        [
         "O",
         "O"
        ],
        [
         "P",
         "P"
        ],
        [
         "Q",
         "Q"
        ],
        [
         "R",
         "R"
        ],
        [
         "S",
         "S"
        ],
        [
         "T",
         "T"
        ],
        [
         "U",
         "U"
        ],
        [
         "V",
         "V"
        ],
        [
         "W",
         "W"
        ],
        [
         "X",
         "X"
        ],
        [
         "Y",
         "Y"
        ],
        [
         "Z",
         "Z"
        ],
        [
         "↑",
         "<Up>"
        ],
        [
         "↓",
         "<Down>"
        ],
        [
         "→",
         "<Right>"
        ],
        [
         "←",
         "<Left>"
        ]
       ],
       "value": "a"
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_otherKeyboard",
   "cat": "unihiker_event",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "reporter",
   "lines": [
    {
     "text": "其他键盘 %1",
     "args": [
      {
       "type": "field_dropdown",
       "name": "KEYBOARD",
       "options": [
        [
         "F1",
         "<F1>"
        ],
        [
         "F2",
         "<F2>"
        ],
        [
         "F3",
         "<F3>"
        ],
        [
         "F4",
         "<F4>"
        ],
        [
         "F5",
         "<F5>"
        ],
        [
         "F6",
         "<F6>"
        ],
        [
         "F7",
         "<F7>"
        ],
        [
         "F8",
         "<F8>"
        ],
        [
         "F9",
         "<F9>"
        ],
        [
         "F10",
         "<F10>"
        ],
        [
         "F11",
         "<F11>"
        ],
        [
         "F12",
         "<F12>"
        ],
        [
         "删除",
         "<Delete>"
        ],
        [
         "回格",
         "<BackSpace>"
        ],
        [
         "制表",
         "<Tab>"
        ],
        [
         "回车",
         "<Return>"
        ],
        [
         "暂停",
         "<Pause>"
        ],
        [
         "ESC",
         "<Escape>"
        ],
        [
         "空格",
         "<space>"
        ],
        [
         "插入",
         "<Insert>"
        ],
        [
         "起始",
         "<Home>"
        ],
        [
         "结束",
         "<End>"
        ],
        [
         "上一页",
         "<Prior>"
        ],
        [
         "下一页",
         "<Next>"
        ],
        [
         "数字键盘锁定",
         "<Num_Lock>"
        ],
        [
         "大写锁定",
         "<Caps_Lock>"
        ],
        [
         "右Shift",
         "<Shift_R>"
        ],
        [
         "左Shift",
         "<Shift_L>"
        ],
        [
         "右Control",
         "<Control_R>"
        ],
        [
         "左Control",
         "<Control_L>"
        ],
        [
         "右Alt",
         "<Alt_R>"
        ],
        [
         "左Alt",
         "<Alt_L>"
        ]
       ],
       "value": "<F1>"
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_waitForWhenButtonABPress",
   "cat": "unihiker_event",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "等待直到行空板按键 %1 被按下",
     "args": [
      {
       "type": "field_dropdown",
       "name": "BUTTONAB",
       "options": [
        [
         "A",
         "a"
        ],
        [
         "B",
         "b"
        ]
       ],
       "value": "a"
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_startThread",
   "cat": "unihiker_thread",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "线程对象 %1 启动",
     "args": [
      {
       "type": "input_value",
       "name": "THREAD",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "thread1"
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_quitThread",
   "cat": "unihiker_thread",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "线程对象 %1 停止",
     "args": [
      {
       "type": "input_value",
       "name": "THREAD",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "thread1"
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_whenThreadStart",
   "cat": "unihiker_thread",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "hat",
   "lines": [
    {
     "text": "当线程对象 %1 启动后执行",
     "args": [
      {
       "type": "input_value",
       "name": "THREAD",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "thread1"
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_playMusic",
   "cat": "unihiker_buzzer",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "播放音乐 %1 重复 %2",
     "args": [
      {
       "type": "field_dropdown",
       "name": "MUSIC",
       "options": [
        [
         "DADADADUM",
         "DADADADUM"
        ],
        [
         "ENTERTAINER",
         "ENTERTAINER"
        ],
        [
         "PRELUDE",
         "PRELUDE"
        ],
        [
         "ODE",
         "ODE"
        ],
        [
         "NYAN",
         "NYAN"
        ],
        [
         "RINGTONE",
         "RINGTONE"
        ],
        [
         "FUNK",
         "FUNK"
        ],
        [
         "BLUES",
         "BLUES"
        ],
        [
         "BIRTHDAY",
         "BIRTHDAY"
        ],
        [
         "WEDDING",
         "WEDDING"
        ],
        [
         "FUNERAL",
         "FUNERAL"
        ],
        [
         "PUNCHLINE",
         "PUNCHLINE"
        ],
        [
         "BADDY",
         "BADDY"
        ],
        [
         "CHASE",
         "CHASE"
        ],
        [
         "BA_DING",
         "BA_DING"
        ],
        [
         "WAWAWAWAA",
         "WAWAWAWAA"
        ],
        [
         "JUMP_UP",
         "JUMP_UP"
        ],
        [
         "JUMP_DOWN",
         "JUMP_DOWN"
        ],
        [
         "POWER_UP",
         "POWER_UP"
        ],
        [
         "POWER_DOWN",
         "POWER_DOWN"
        ]
       ],
       "value": "DADADADUM"
      },
      {
       "type": "field_dropdown",
       "name": "REPEAT",
       "options": [
        [
         "播放一次",
         "Once"
        ],
        [
         "无限循环",
         "Forever"
        ],
        [
         "在后台播放一次",
         "OnceInBackground"
        ],
        [
         "在后台无限循环",
         "ForeverInBackground"
        ]
       ],
       "value": "Once"
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_musicSetTempo",
   "cat": "unihiker_buzzer",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "设置每拍等同 %1 分音符， 每分钟节拍数 %2",
     "args": [
      {
       "type": "input_value",
       "name": "TICKS",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "4"
        }
       }
      },
      {
       "type": "input_value",
       "name": "TEMPO",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "60"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_setBuzzerFreq",
   "cat": "unihiker_buzzer",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "播放音符 %1 %2 拍",
     "args": [
      {
       "type": "input_value",
       "name": "NOTE",
       "shadow": {
        "type": "piano",
        "fields": {
         "PIANO": "131"
        }
       }
      },
      {
       "type": "input_value",
       "name": "BEAT",
       "shadow": {
        "type": "ext-DFRobot-unihiker@0.0.3_menu_getBeatMenu",
        "fields": {
         "getBeatMenu": "1"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_backgroundSetBuzzerFreq",
   "cat": "unihiker_buzzer",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "后台播放音符 %1",
     "args": [
      {
       "type": "input_value",
       "name": "NOTE",
       "shadow": {
        "type": "piano",
        "fields": {
         "PIANO": "131"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_buzzerSwitch",
   "cat": "unihiker_buzzer",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "停止后台播放",
     "args": []
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_buzzerRedirect",
   "cat": "unihiker_buzzer",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "蜂鸣器重定向到引脚 %1",
     "args": [
      {
       "type": "input_value",
       "name": "PIN",
       "shadow": {
        "type": "ext-DFRobot-unihiker@0.0.3_menu_getUnihikerBuzzerRedirect_Menu",
        "fields": {
         "getUnihikerBuzzerRedirect_Menu": "P0"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_getRecord",
   "cat": "unihiker_audio",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "录音 %1 秒直到结束，文件名 %2",
     "args": [
      {
       "type": "input_value",
       "name": "TIME",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "10"
        }
       }
      },
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "record.wav"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_getRecordBackground",
   "cat": "unihiker_audio",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "开始后台录音，文件名 %1",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "record.wav"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_stopRecordBackground",
   "cat": "unihiker_audio",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "结束后台录音",
     "args": []
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_playAudio",
   "cat": "unihiker_audio",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "播放音频文件 %1 直到结束",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "record.wav"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_startPlayAudioBackground",
   "cat": "unihiker_audio",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "开始后台播放音频文件 %1",
     "args": [
      {
       "type": "input_value",
       "name": "NAME",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "record.wav"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_getBgAudioRemainingDuration",
   "cat": "unihiker_audio",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "reporter",
   "lines": [
    {
     "text": "获取后台播放音频的剩余时长(秒)",
     "args": []
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_pauseBgAudio",
   "cat": "unihiker_audio",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "暂停后台播放",
     "args": []
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_continueBgAudio",
   "cat": "unihiker_audio",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "重新开始后台播放",
     "args": []
    }
   ]
  },
  {
   "type": "ext-DFRobot-unihiker@0.0.3_stopBgAudio",
   "cat": "unihiker_audio",
   "colour": "#00C4DD",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "结束后台播放",
     "args": []
    }
   ]
  },
  {
   "type": "ext-DFRobot-pinpongBase@0.0.2_pinpongInit",
   "cat": "pinpong",
   "colour": "#FF6680",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "pinpong初始化 板型 %1 端口 %2",
     "args": [
      {
       "type": "field_dropdown",
       "name": "Board",
       "options": [
        [
         "自动识别",
         "auto"
        ],
        [
         "行空板",
         "unihiker"
        ],
        [
         "Arduino UNO",
         "uno"
        ],
        [
         "Arduino Leonardo",
         "leonardo"
        ],
        [
         "Arduino Nano",
         "nano"
        ],
        [
         "Arduino Mega1280",
         "mega1280"
        ],
        [
         "Arduino Mega2560",
         "mega2560"
        ],
        [
         "micro:bit",
         "microbit"
        ],
        [
         "掌控板",
         "handpy"
        ],
        [
         "虚谷号",
         "xugu"
        ],
        [
         "树莓派",
         "rpi"
        ],
        [
         "Firebeetle ESP32",
         "firebeetle_esp32"
        ],
        [
         "Firebeetle ESP8266",
         "firebeetle_esp8266"
        ],
        [
         "LattePanda",
         "lp"
        ],
        [
         "ESP32",
         "esp32"
        ],
        [
         "ESP8266",
         "esp8266"
        ],
        [
         "哪吒板",
         "nezha"
        ],
        [
         "JH7100",
         "JH7100"
        ],
        [
         "win",
         "win"
        ]
       ],
       "value": "auto"
      },
      {
       "type": "input_value",
       "name": "Port",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "auto"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-pinpongBase@0.0.2_pinpongUpdateFirmware",
   "cat": "pinpong",
   "colour": "#FF6680",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "pinpong更新固件 板型 %1 端口 %2",
     "args": [
      {
       "type": "field_dropdown",
       "name": "Board",
       "options": [
        [
         "自动识别",
         "auto"
        ],
        [
         "行空板",
         "unihiker"
        ],
        [
         "Arduino UNO",
         "uno"
        ],
        [
         "Arduino Leonardo",
         "leonardo"
        ],
        [
         "Arduino Nano",
         "nano"
        ],
        [
         "Arduino Mega1280",
         "mega1280"
        ],
        [
         "Arduino Mega2560",
         "mega2560"
        ],
        [
         "micro:bit",
         "microbit"
        ],
        [
         "掌控板",
         "handpy"
        ],
        [
         "虚谷号",
         "xugu"
        ],
        [
         "树莓派",
         "rpi"
        ],
        [
         "Firebeetle ESP32",
         "firebeetle_esp32"
        ],
        [
         "Firebeetle ESP8266",
         "firebeetle_esp8266"
        ],
        [
         "LattePanda",
         "lp"
        ],
        [
         "ESP32",
         "esp32"
        ],
        [
         "ESP8266",
         "esp8266"
        ],
        [
         "哪吒板",
         "nezha"
        ],
        [
         "JH7100",
         "JH7100"
        ],
        [
         "win",
         "win"
        ]
       ],
       "value": "auto"
      },
      {
       "type": "input_value",
       "name": "Port",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "auto"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-pinpongBase@0.0.2_pinInit",
   "cat": "pinpong",
   "colour": "#FF6680",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "%1 pin初始化 引脚号 %2 模式 %3",
     "args": [
      {
       "type": "input_value",
       "name": "Instance",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "pin1"
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "Pin",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "D13"
        },
        "symbol": "\"\"",
        "quote": true
       }
      },
      {
       "type": "field_dropdown",
       "name": "Mod",
       "options": [
        [
         "数字输出",
         "OUT"
        ],
        [
         "数字输入",
         "IN"
        ],
        [
         "模拟输入",
         "ANALOG"
        ],
        [
         "模拟输出",
         "PWM"
        ],
        [
         "无",
         "NULL"
        ]
       ],
       "value": "NULL"
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-pinpongBase@0.0.2_readPinValue",
   "cat": "pinpong",
   "colour": "#FF6680",
   "icon": true,
   "shape": "reporter",
   "lines": [
    {
     "text": "%1 读数字值",
     "args": [
      {
       "type": "input_value",
       "name": "Instance",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "pin1"
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-pinpongBase@0.0.2_setPinValue",
   "cat": "pinpong",
   "colour": "#FF6680",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "%1 设置数字输出 值 %2",
     "args": [
      {
       "type": "input_value",
       "name": "Instance",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "pin1"
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "Value",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "1"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-pinpongBase@0.0.2_readAnalogValue",
   "cat": "pinpong",
   "colour": "#FF6680",
   "icon": true,
   "shape": "reporter",
   "lines": [
    {
     "text": "%1 读模拟值",
     "args": [
      {
       "type": "input_value",
       "name": "Instance",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "pin1"
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-pinpongBase@0.0.2_setAnalogValue",
   "cat": "pinpong",
   "colour": "#FF6680",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "%1 设置模拟输出(PWM) 值 %2",
     "args": [
      {
       "type": "input_value",
       "name": "Instance",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "pin1"
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "Value",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "255"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-pyMqtt@0.0.2_topic_eventHeadInner_",
   "cat": "pymqtt",
   "colour": "#8B93E9",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "MQTT主题",
     "args": []
    }
   ]
  },
  {
   "type": "ext-DFRobot-pyMqtt@0.0.2_mqttInfo_eventHeadInner_",
   "cat": "pymqtt",
   "colour": "#8B93E9",
   "icon": false,
   "shape": "reporter",
   "lines": [
    {
     "text": "MQTT信息",
     "args": []
    }
   ]
  },
  {
   "type": "ext-DFRobot-pyMqtt@0.0.2_initMqtt",
   "cat": "pymqtt",
   "colour": "#8B93E9",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "初始化MQTT %1",
     "args": [
      {
       "type": "input_value",
       "name": "SETTING",
       "shadow": {
        "type": "form_settings",
        "fields": {
         "FORM_SETTINGS": "{\"platform\":\"easy iot\",\"platform_child\":{\"easy_iot\":{\"Server\":\"China\",\"Port\":\"1883\",\"Username\":\"BJfSnAzni4\",\"Password\":\"BJfSnAzni4\"},\"siot\":{\"Server\":\"192.168.\",\"Port\":\"1883\",\"User\":\"siot\",\"Password\":\"dfrobot\"}}}"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-pyMqtt@0.0.2_connect",
   "cat": "pymqtt",
   "colour": "#8B93E9",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "MQTT发起连接",
     "args": []
    }
   ]
  },
  {
   "type": "ext-DFRobot-pyMqtt@0.0.2_loop_forever",
   "cat": "pymqtt",
   "colour": "#8B93E9",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "MQTT保持连接,永久",
     "args": []
    }
   ]
  },
  {
   "type": "ext-DFRobot-pyMqtt@0.0.2_loop_never_forever",
   "cat": "pymqtt",
   "colour": "#8B93E9",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "MQTT保持连接,超时时间 %1 秒",
     "args": [
      {
       "type": "input_value",
       "name": "Time",
       "shadow": {
        "type": "math_slider",
        "fields": {
         "NUM": "30"
        },
        "min": 1,
        "max": 59
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-pyMqtt@0.0.2_disconnect",
   "cat": "pymqtt",
   "colour": "#8B93E9",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "MQTT断开连接",
     "args": []
    }
   ]
  },
  {
   "type": "ext-DFRobot-pyMqtt@0.0.2_subscribe",
   "cat": "pymqtt",
   "colour": "#8B93E9",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "MQTT订阅 %1",
     "args": [
      {
       "type": "input_value",
       "name": "Topic",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "topic/a"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-pyMqtt@0.0.2_pushlish",
   "cat": "pymqtt",
   "colour": "#8B93E9",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "MQTT发布 %1 到 %2",
     "args": [
      {
       "type": "input_value",
       "name": "INFO",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "hello"
        },
        "symbol": "\"\"",
        "quote": true
       }
      },
      {
       "type": "input_value",
       "name": "Topic",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "topic/a"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-pyMqtt@0.0.2_pushlish_save",
   "cat": "pymqtt",
   "colour": "#8B93E9",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "MQTT发布 %1 到 %2 并存数据库 (SIoT V2)",
     "args": [
      {
       "type": "input_value",
       "name": "INFO",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "hello"
        },
        "symbol": "\"\"",
        "quote": true
       }
      },
      {
       "type": "input_value",
       "name": "Topic",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "topic/a"
        },
        "symbol": "\"\"",
        "quote": true
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-pyMqtt@0.0.2_received",
   "cat": "pymqtt",
   "colour": "#8B93E9",
   "icon": true,
   "shape": "hat",
   "lines": [
    {
     "text": "当MQTT从 %1 接收到 %2",
     "args": [
      {
       "type": "input_value",
       "name": "Topic",
       "shadow": {
        "type": "ext-DFRobot-pyMqtt@0.0.2_topic_eventHeadInner_",
        "fields": {},
        "label": "MQTT主题"
       }
      },
      {
       "type": "input_value",
       "name": "MqttInfo",
       "shadow": {
        "type": "ext-DFRobot-pyMqtt@0.0.2_mqttInfo_eventHeadInner_",
        "fields": {},
        "label": "MQTT信息"
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-DFR0067@0.0.2_dhtInit",
   "cat": "dht",
   "colour": "#FF9F06",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "初始化温湿度传感器 %1 型号 %2 引脚 %3",
     "args": [
      {
       "type": "input_value",
       "name": "Dht",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "dht1"
        },
        "quote": false
       }
      },
      {
       "type": "field_dropdown",
       "name": "DhtMod",
       "options": [
        [
         "DHT11",
         "DHT11"
        ],
        [
         "DHT22",
         "DHT22"
        ]
       ],
       "value": "DHT11"
      },
      {
       "type": "input_value",
       "name": "Pin",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "pin1"
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-DFR0067@0.0.2_readCelsius",
   "cat": "dht",
   "colour": "#FF9F06",
   "icon": true,
   "shape": "reporter",
   "lines": [
    {
     "text": "%1 读取 %2",
     "args": [
      {
       "type": "input_value",
       "name": "Dht",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "dht1"
        },
        "quote": false
       }
      },
      {
       "type": "field_dropdown",
       "name": "Type",
       "options": [
        [
         "温度(℃)",
         "Celsius"
        ],
        [
         "湿度(%rh)",
         "HUM"
        ]
       ],
       "value": "Celsius"
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-SER0006@0.0.2_servoInit",
   "cat": "servo",
   "colour": "#9F32F1",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "舵机 %1 初始化引脚 %2",
     "args": [
      {
       "type": "input_value",
       "name": "Servo",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "servo1"
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "Pin",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "pin1"
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-SER0006@0.0.2_setServo",
   "cat": "servo",
   "colour": "#9F32F1",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "舵机 %1 转动到 %2 度位置",
     "args": [
      {
       "type": "input_value",
       "name": "Servo",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "servo1"
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "Deg",
       "shadow": {
        "type": "math_angle",
        "fields": {
         "NUM": "90"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-SEN0001@0.0.2_sr04_urm10Init",
   "cat": "sonar",
   "colour": "#FF9F06",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "超声波传感器 %1 初始化 trig引脚 %2 echo引脚 %3",
     "args": [
      {
       "type": "input_value",
       "name": "Sr04_urm10",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "sonar1"
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "Triger",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "pin1"
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "Echo",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "pin2"
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-SEN0001@0.0.2_readSr04_urm10",
   "cat": "sonar",
   "colour": "#FF9F06",
   "icon": true,
   "shape": "reporter",
   "lines": [
    {
     "text": "读取超声波传感器 %1 距离(cm)",
     "args": [
      {
       "type": "input_value",
       "name": "Sr04_urm10",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "sonar1"
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-FIT0352@0.0.2_neopixelInit",
   "cat": "neopixel",
   "colour": "#9F32F1",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "初始化 RGB灯 %1 引脚 %2 灯数 %3",
     "args": [
      {
       "type": "input_value",
       "name": "Np",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "np1"
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "Pin",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "pin1"
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "Num",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "7"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-FIT0352@0.0.2_setNeopixel",
   "cat": "neopixel",
   "colour": "#9F32F1",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "%1 设置第 %2 个灯的颜色 %3",
     "args": [
      {
       "type": "input_value",
       "name": "Np",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "np1"
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "No",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "Color",
       "shadow": {
        "type": "colour_palette",
        "fields": {
         "COLOUR": "#0000ff"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-FIT0352@0.0.2_showColorFromWith",
   "cat": "neopixel",
   "colour": "#9F32F1",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "RGB灯 %1 灯号 %2 到 %3 显示颜色 %4",
     "args": [
      {
       "type": "input_value",
       "name": "Np",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "np1"
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "NUM1",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "NUM2",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "4"
        }
       }
      },
      {
       "type": "input_value",
       "name": "COLOR",
       "shadow": {
        "type": "colour_palette",
        "fields": {
         "COLOUR": "#0000ff"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-FIT0352@0.0.2_showGradientColor",
   "cat": "neopixel",
   "colour": "#9F32F1",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "RGB灯 %1 灯号 %2 到 %3 显示渐变颜色 色调从 %4 到 %5",
     "args": [
      {
       "type": "input_value",
       "name": "Np",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "np1"
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "NUM1",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "NUM2",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "4"
        }
       }
      },
      {
       "type": "input_value",
       "name": "COLOR1",
       "shadow": {
        "type": "math_slider",
        "fields": {
         "NUM": "1"
        },
        "min": 1,
        "max": 360
       }
      },
      {
       "type": "input_value",
       "name": "COLOR2",
       "shadow": {
        "type": "math_slider",
        "fields": {
         "NUM": "360"
        },
        "min": 1,
        "max": 360
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-FIT0352@0.0.2_color",
   "cat": "neopixel",
   "colour": "#9F32F1",
   "icon": true,
   "shape": "reporter",
   "lines": [
    {
     "text": "红 %1 绿 %2 蓝 %3",
     "args": [
      {
       "type": "input_value",
       "name": "Red",
       "shadow": {
        "type": "math_slider",
        "fields": {
         "NUM": "255"
        },
        "min": 0,
        "max": 255
       }
      },
      {
       "type": "input_value",
       "name": "Green",
       "shadow": {
        "type": "math_slider",
        "fields": {
         "NUM": "255"
        },
        "min": 0,
        "max": 255
       }
      },
      {
       "type": "input_value",
       "name": "Blue",
       "shadow": {
        "type": "math_slider",
        "fields": {
         "NUM": "255"
        },
        "min": 0,
        "max": 255
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-FIT0352@0.0.2_brightness",
   "cat": "neopixel",
   "colour": "#9F32F1",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "RGB灯 %1 设置亮度 %2",
     "args": [
      {
       "type": "input_value",
       "name": "Np",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "np1"
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "BRIGHTNESS",
       "shadow": {
        "type": "math_slider",
        "fields": {
         "NUM": "255"
        },
        "min": 0,
        "max": 255
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-FIT0352@0.0.2_neopixelClearSingle",
   "cat": "neopixel",
   "colour": "#9F32F1",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "RGB灯 %1 熄灭第 %2 个灯",
     "args": [
      {
       "type": "input_value",
       "name": "Np",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "np1"
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "No",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-FIT0352@0.0.2_neopixelClearMultiple",
   "cat": "neopixel",
   "colour": "#9F32F1",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "RGB灯 %1 熄灭灯号 %2 到 %3",
     "args": [
      {
       "type": "input_value",
       "name": "Np",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "np1"
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "NUM1",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      },
      {
       "type": "input_value",
       "name": "NUM2",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "4"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-FIT0352@0.0.2_neopixelClear",
   "cat": "neopixel",
   "colour": "#9F32F1",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "RGB灯 %1 全部熄灭",
     "args": [
      {
       "type": "input_value",
       "name": "Np",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "np1"
        },
        "quote": false
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-FIT0352@0.0.2_shiftPixelsToShow",
   "cat": "neopixel",
   "colour": "#9F32F1",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "RGB灯 %1 移动 %2 单位",
     "args": [
      {
       "type": "input_value",
       "name": "Np",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "np1"
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "NUM",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-FIT0352@0.0.2_rotatePixelsToShow",
   "cat": "neopixel",
   "colour": "#9F32F1",
   "icon": true,
   "shape": "stack",
   "lines": [
    {
     "text": "RGB灯 %1 循环移动 %2 单位",
     "args": [
      {
       "type": "input_value",
       "name": "Np",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "np1"
        },
        "quote": false
       }
      },
      {
       "type": "input_value",
       "name": "NUM",
       "shadow": {
        "type": "math_number",
        "fields": {
         "NUM": "0"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ittools_wifi_connect",
   "cat": "pywifi",
   "colour": "#237B83",
   "shape": "stack",
   "lines": [
    {
     "text": "启动时连接 Wi-Fi 名称 %1 密码 %2",
     "args": [
      {
       "type": "field_input",
       "name": "SSID",
       "value": ""
      },
      {
       "type": "field_input",
       "name": "PASSWORD",
       "value": ""
      }
     ]
    }
   ]
  },
  {
   "type": "ittools_rfid_when_card_read",
   "cat": "rfid",
   "colour": "#AF4B73",
   "shape": "hat",
   "lines": [
    {
     "text": "当 RFID / NFC 读到卡片",
     "args": []
    }
   ]
  },
  {
   "type": "ittools_rfid_card_id",
   "cat": "rfid",
   "colour": "#AF4B73",
   "shape": "reporter",
   "lines": [
    {
     "text": "读到的卡号",
     "args": []
    }
   ]
  },
  {
   "type": "ext-DFRobot-DFR0231@0.0.2_initSerialNfcIIC",
   "cat": "rfid",
   "colour": "#5867D6",
   "shape": "stack",
   "lines": [
    {
     "text": "初始化RFID/NFC模块接口 I2C 地址0x24",
     "args": []
    }
   ]
  },
  {
   "type": "ext-DFRobot-DFR0231@0.0.2_writeSerialNfc",
   "cat": "rfid",
   "colour": "#5867D6",
   "shape": "stack",
   "lines": [
    {
     "text": "RFID/NFC模块 数据块 %1 第 %2 字节写入 %3",
     "args": [
      {
       "type": "input_value",
       "name": "DATABLOCK",
       "shadow": {
        "type": "ext-DFRobot-DFR0231@0.0.2_menu_datablockMenu",
        "fields": {
         "datablockMenu": "1"
        }
       }
      },
      {
       "type": "input_value",
       "name": "BYTES",
       "shadow": {
        "type": "ext-DFRobot-DFR0231@0.0.2_menu_bytesMenu",
        "fields": {
         "bytesMenu": "1"
        }
       }
      },
      {
       "type": "input_value",
       "name": "VALUE",
       "shadow": {
        "type": "math_nfc_byte",
        "fields": {
         "NUM": 200
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-DFR0231@0.0.2_readSerialNfcAll",
   "cat": "rfid",
   "colour": "#5867D6",
   "shape": "reporter",
   "lines": [
    {
     "text": "读取RFID/NFC模块 数据块 %1 所有数据(string)",
     "args": [
      {
       "type": "input_value",
       "name": "DATABLOCK",
       "shadow": {
        "type": "ext-DFRobot-DFR0231@0.0.2_menu_datablockMenu",
        "fields": {
         "datablockMenu": "1"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-DFR0231@0.0.2_readSerialNfc",
   "cat": "rfid",
   "colour": "#5867D6",
   "shape": "reporter",
   "lines": [
    {
     "text": "读取RFID/NFC模块 数据块 %1 第 %2 字节(number)",
     "args": [
      {
       "type": "input_value",
       "name": "DATABLOCK",
       "shadow": {
        "type": "ext-DFRobot-DFR0231@0.0.2_menu_datablockMenu",
        "fields": {
         "datablockMenu": "1"
        }
       }
      },
      {
       "type": "input_value",
       "name": "BYTES",
       "shadow": {
        "type": "ext-DFRobot-DFR0231@0.0.2_menu_bytesMenu",
        "fields": {
         "bytesMenu": "1"
        }
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-DFR0231@0.0.2_readSerialNfcUid",
   "cat": "rfid",
   "colour": "#5867D6",
   "shape": "reporter",
   "lines": [
    {
     "text": "读取RFID/NFC模块 UID(string)",
     "args": []
    }
   ]
  },
  {
   "type": "ext-DFRobot-DFR0231@0.0.2_scanSerialNfcUid",
   "cat": "rfid",
   "colour": "#5867D6",
   "shape": "boolean",
   "lines": [
    {
     "text": "检测到卡片 UID: %1 ？",
     "args": [
      {
       "type": "input_value",
       "name": "TEXT",
       "shadow": {
        "type": "text",
        "fields": {
         "TEXT": "4978ef9c"
        },
        "quote": true,
        "symbol": "\"\""
       }
      }
     ]
    }
   ]
  },
  {
   "type": "ext-DFRobot-DFR0231@0.0.2_scanSerialNfc",
   "cat": "rfid",
   "colour": "#5867D6",
   "shape": "boolean",
   "lines": [
    {
     "text": "检测到卡片？",
     "args": []
    }
   ]
  }
 ],
 "menus": {
  "ext-DFRobot-unihiker@0.0.3_menu_getUnihikerPinMenu": {
   "field": "getUnihikerPinMenu",
   "options": [
    [
     "P25(L)",
     "P25"
    ],
    [
     "P21(~A)",
     "P21"
    ],
    [
     "P22(~A)",
     "P22"
    ],
    [
     "P23(~)",
     "P23"
    ],
    [
     "P24",
     "P24"
    ],
    [
     "P26(Buzzer)",
     "P26"
    ],
    [
     "P27(A键)",
     "P27"
    ],
    [
     "P28(B键)",
     "P28"
    ],
    [
     "P0(~A)",
     "P0"
    ],
    [
     "P1(A)",
     "P1"
    ],
    [
     "P2(~A)",
     "P2"
    ],
    [
     "P3(~A)",
     "P3"
    ],
    [
     "P4(A)",
     "P4"
    ],
    [
     "P5",
     "P5"
    ],
    [
     "P6",
     "P6"
    ],
    [
     "P7",
     "P7"
    ],
    [
     "P8(~)",
     "P8"
    ],
    [
     "P9(~)",
     "P9"
    ],
    [
     "P10(~A)",
     "P10"
    ],
    [
     "P11",
     "P11"
    ],
    [
     "P12",
     "P12"
    ],
    [
     "P13",
     "P13"
    ],
    [
     "P14",
     "P14"
    ],
    [
     "P15",
     "P15"
    ],
    [
     "P16(~)",
     "P16"
    ],
    [
     "P19(SCL)",
     "P19"
    ],
    [
     "P20(SDA)",
     "P20"
    ]
   ]
  },
  "ext-DFRobot-unihiker@0.0.3_menu_getUnihikerDigitalPinRead_Menu": {
   "field": "getUnihikerDigitalPinRead_Menu",
   "options": [
    [
     "P21(~A)",
     "P21"
    ],
    [
     "P22(~A)",
     "P22"
    ],
    [
     "P23(~)",
     "P23"
    ],
    [
     "P24",
     "P24"
    ],
    [
     "P0(~A)",
     "P0"
    ],
    [
     "P1(A)",
     "P1"
    ],
    [
     "P2(~A)",
     "P2"
    ],
    [
     "P3(~A)",
     "P3"
    ],
    [
     "P4(A)",
     "P4"
    ],
    [
     "P5",
     "P5"
    ],
    [
     "P6",
     "P6"
    ],
    [
     "P7",
     "P7"
    ],
    [
     "P8(~)",
     "P8"
    ],
    [
     "P9(~)",
     "P9"
    ],
    [
     "P10(~A)",
     "P10"
    ],
    [
     "P11",
     "P11"
    ],
    [
     "P12",
     "P12"
    ],
    [
     "P13",
     "P13"
    ],
    [
     "P14",
     "P14"
    ],
    [
     "P15",
     "P15"
    ],
    [
     "P16(~)",
     "P16"
    ]
   ]
  },
  "ext-DFRobot-unihiker@0.0.3_menu_getUnihikerReadPinAdc_Menu": {
   "field": "getUnihikerReadPinAdc_Menu",
   "options": [
    [
     "P21(~A)",
     "P21"
    ],
    [
     "P22(~A)",
     "P22"
    ],
    [
     "P0(~A)",
     "P0"
    ],
    [
     "P1(A)",
     "P1"
    ],
    [
     "P2(~A)",
     "P2"
    ],
    [
     "P3(~A)",
     "P3"
    ],
    [
     "P4(A)",
     "P4"
    ],
    [
     "P10(~A)",
     "P10"
    ]
   ]
  },
  "ext-DFRobot-unihiker@0.0.3_menu_getUnihikerDigitalPinWrite_Menu": {
   "field": "getUnihikerDigitalPinWrite_Menu",
   "options": [
    [
     "P25(L)",
     "P25"
    ],
    [
     "P21(~A)",
     "P21"
    ],
    [
     "P22(~A)",
     "P22"
    ],
    [
     "P23(~)",
     "P23"
    ],
    [
     "P24",
     "P24"
    ],
    [
     "P0(~A)",
     "P0"
    ],
    [
     "P1(A)",
     "P1"
    ],
    [
     "P2(~A)",
     "P2"
    ],
    [
     "P3(~A)",
     "P3"
    ],
    [
     "P4(A)",
     "P4"
    ],
    [
     "P5",
     "P5"
    ],
    [
     "P6",
     "P6"
    ],
    [
     "P7",
     "P7"
    ],
    [
     "P8(~)",
     "P8"
    ],
    [
     "P9(~)",
     "P9"
    ],
    [
     "P10(~A)",
     "P10"
    ],
    [
     "P11",
     "P11"
    ],
    [
     "P12",
     "P12"
    ],
    [
     "P13",
     "P13"
    ],
    [
     "P14",
     "P14"
    ],
    [
     "P15",
     "P15"
    ],
    [
     "P16(~)",
     "P16"
    ]
   ]
  },
  "ext-DFRobot-unihiker@0.0.3_menu_getUnihikerAnalogPinWrite_Menu": {
   "field": "getUnihikerAnalogPinWrite_Menu",
   "options": [
    [
     "P21(~A)",
     "P21"
    ],
    [
     "P22(~A)",
     "P22"
    ],
    [
     "P23(~)",
     "P23"
    ],
    [
     "P0(~A)",
     "P0"
    ],
    [
     "P2(~A)",
     "P2"
    ],
    [
     "P3(~A)",
     "P3"
    ],
    [
     "P8(~)",
     "P8"
    ],
    [
     "P9(~)",
     "P9"
    ],
    [
     "P10(~A)",
     "P10"
    ],
    [
     "P16(~)",
     "P16"
    ]
   ]
  },
  "ext-DFRobot-unihiker@0.0.3_menu_getExpressionMenu": {
   "field": "getExpressionMenu",
   "options": [
    [
     "愤怒",
     "\"Angry\""
    ],
    [
     "紧张",
     "\"Nerve\""
    ],
    [
     "平静",
     "\"Peace\""
    ],
    [
     "惊讶",
     "\"Shock\""
    ],
    [
     "睡觉",
     "\"Sleep\""
    ],
    [
     "微笑",
     "\"Smile\""
    ],
    [
     "冒汗",
     "\"Sweat\""
    ],
    [
     "思考",
     "\"Think\""
    ],
    [
     "眨眼",
     "\"Wink\""
    ]
   ]
  },
  "ext-DFRobot-unihiker@0.0.3_menu_getBeatMenu": {
   "field": "getBeatMenu",
   "options": [
    [
     "1/4",
     "1/4"
    ],
    [
     "1/2",
     "1/2"
    ],
    [
     "3/4",
     "3/4"
    ],
    [
     "1",
     "1"
    ],
    [
     "3/2",
     "3/2"
    ],
    [
     "2",
     "2"
    ],
    [
     "3",
     "3"
    ],
    [
     "4",
     "4"
    ]
   ]
  },
  "ext-DFRobot-unihiker@0.0.3_menu_getUnihikerBuzzerRedirect_Menu": {
   "field": "getUnihikerBuzzerRedirect_Menu",
   "options": [
    [
     "P21(~A)",
     "P21"
    ],
    [
     "P22(~A)",
     "P22"
    ],
    [
     "P23(~)",
     "P23"
    ],
    [
     "P0(~A)",
     "P0"
    ],
    [
     "P2(~A)",
     "P2"
    ],
    [
     "P3(~A)",
     "P3"
    ],
    [
     "P8(~)",
     "P8"
    ],
    [
     "P9(~)",
     "P9"
    ],
    [
     "P10(~A)",
     "P10"
    ]
   ]
  },
  "ext-DFRobot-DFR0231@0.0.2_menu_datablockMenu": {
   "field": "datablockMenu",
   "options": [
    [
     "1",
     "1"
    ],
    [
     "2",
     "2"
    ],
    [
     "4",
     "4"
    ],
    [
     "5",
     "5"
    ],
    [
     "6",
     "6"
    ],
    [
     "8",
     "8"
    ],
    [
     "9",
     "9"
    ],
    [
     "10",
     "10"
    ],
    [
     "12",
     "12"
    ],
    [
     "13",
     "13"
    ],
    [
     "14",
     "14"
    ],
    [
     "16",
     "16"
    ],
    [
     "17",
     "17"
    ],
    [
     "18",
     "18"
    ],
    [
     "20",
     "20"
    ],
    [
     "21",
     "21"
    ],
    [
     "22",
     "22"
    ],
    [
     "24",
     "24"
    ],
    [
     "25",
     "25"
    ],
    [
     "26",
     "26"
    ],
    [
     "28",
     "28"
    ],
    [
     "29",
     "29"
    ],
    [
     "30",
     "30"
    ],
    [
     "32",
     "32"
    ],
    [
     "33",
     "33"
    ],
    [
     "34",
     "34"
    ],
    [
     "36",
     "36"
    ],
    [
     "37",
     "37"
    ],
    [
     "38",
     "38"
    ],
    [
     "40",
     "40"
    ],
    [
     "41",
     "41"
    ],
    [
     "42",
     "42"
    ],
    [
     "44",
     "44"
    ],
    [
     "45",
     "45"
    ],
    [
     "46",
     "46"
    ],
    [
     "48",
     "48"
    ],
    [
     "49",
     "49"
    ],
    [
     "50",
     "50"
    ],
    [
     "52",
     "52"
    ],
    [
     "53",
     "53"
    ],
    [
     "54",
     "54"
    ],
    [
     "56",
     "56"
    ],
    [
     "57",
     "57"
    ],
    [
     "58",
     "58"
    ],
    [
     "60",
     "60"
    ],
    [
     "61",
     "61"
    ],
    [
     "62",
     "62"
    ]
   ],
   "colour": "#5867D6"
  },
  "ext-DFRobot-DFR0231@0.0.2_menu_bytesMenu": {
   "field": "bytesMenu",
   "options": [
    [
     "1",
     "1"
    ],
    [
     "2",
     "2"
    ],
    [
     "3",
     "3"
    ],
    [
     "4",
     "4"
    ],
    [
     "5",
     "5"
    ],
    [
     "6",
     "6"
    ],
    [
     "7",
     "7"
    ],
    [
     "8",
     "8"
    ],
    [
     "9",
     "9"
    ],
    [
     "10",
     "10"
    ],
    [
     "11",
     "11"
    ],
    [
     "12",
     "12"
    ],
    [
     "13",
     "13"
    ],
    [
     "14",
     "14"
    ],
    [
     "15",
     "15"
    ],
    [
     "16",
     "16"
    ]
   ],
   "colour": "#5867D6"
  }
 }
};

package com.ittools.homework.web;

import com.ittools.homework.service.AgentRoomPolicy;
import com.ittools.platform.web.ApiResponse;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequestMapping("/api/admin/agent-rooms")
public class AgentRoomController {
    private final AgentRoomPolicy rooms;
    public AgentRoomController(AgentRoomPolicy rooms) { this.rooms = rooms; }

    @GetMapping
    public ApiResponse<List<Map<String,Object>>> list() {
        return ApiResponse.ok(rooms.list());
    }

    @PutMapping("/{id}")
    public ApiResponse<Void> change(@PathVariable long id, @RequestBody Map<String,String> body) {
        rooms.change(id,body.get("mode"));
        return ApiResponse.ok(null);
    }
}
